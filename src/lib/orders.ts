import { randomInt } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { box } from "@/config/box";
import { conflicts } from "./allergies";
import type { OrderInput } from "./order-input";
import { CLUE3_MINUTES_BEFORE, hourLabel, toMinutes, type Timetable } from "./schedule";

export const HOLD_MINUTES = 10;
/** Commandes en attente tolérées par adresse IP (les réseaux mobiles la partagent). */
const MAX_PENDING_PER_IP = 10;

/** Une place est prise si la commande est payée, ou en attente et non expirée. `$n` = maintenant. */
const holdsPlace = (n: number) =>
  `(statut in ('paye', 'livre') or (statut = 'en_attente' and expire_a > $${n}))`;

export type SlotAvailability = { id: number; time: string; remaining: number };

export type OpenWeek = {
  id: number;
  deliveryDate: string;
  closesAt: Date;
  price: number;
  allergens: string[];
  /** `null` : indice pas encore publié. */
  clues: (string | null)[];
  stock: number;
  remaining: number;
  slots: SlotAvailability[];
};

/**
 * Indice 3 : réservé aux commandes payées, 30 minutes avant le créneau du client.
 * `n` numérote le paramètre « maintenant » ; la requête joint `weeks w` et `slots s`.
 */
export const publishedClue3 = (n: number) =>
  `case when $${n} >= (w.date_livraison - interval '${CLUE3_MINUTES_BEFORE} minutes' + s.heure) at time zone 'Africa/Porto-Novo'
        then nullif(w.indice_3, '') end`;

/** « 19h00 » → « 18h30 » : l'heure à laquelle l'indice 3 arrive pour ce créneau. */
export const clue3Time = (slot: string) => hourLabel(toMinutes(slot.replace("h", ":"))! - CLUE3_MINUTES_BEFORE);

export type PastDish = { day: string; dish: string; clue: string | null };

/**
 * Les derniers plats servis. Un plat n'est dévoilé qu'une fois sa livraison terminée,
 * et seul son nom sort : ni description ni ingrédients.
 */
export async function listPastDishes(db: Pool, now: Date): Promise<PastDish[]> {
  const { rows } = await db.query(
    `select w.date_livraison::text as day, w.plat_secret as dish, nullif(w.indice_1, '') as clue
     from weeks w
     where w.plat_secret not in ('À définir', 'Plat à définir')
       and (w.date_livraison + interval '${box.delivery.slotMinutes} minutes'
             + (select max(heure) from slots where week_id = w.id and ouvert)) at time zone 'Africa/Porto-Novo' <= $1
     order by w.date_livraison desc limit 3`,
    [now],
  );
  return rows;
}

/** Horaires à annoncer : ceux de la semaine ouverte, sinon de la dernière préparée. */
export async function getTimetable(db: Pool, now: Date): Promise<Timetable | null> {
  const { rows } = await db.query(
    `select w.date_livraison::text as day, w.cloture_a,
       to_char(min(s.heure), 'HH24:MI') as first, to_char(max(s.heure), 'HH24:MI') as last
     from weeks w join slots s on s.week_id = w.id and s.ouvert
     group by w.id
     order by (w.cloture_a <= $1), case when w.cloture_a > $1 then w.cloture_a end, w.cloture_a desc
     limit 1`,
    [now],
  );
  const week = rows[0];
  return week
    ? {
        day: week.day,
        closesAt: week.cloture_a,
        start: toMinutes(week.first)!,
        end: toMinutes(week.last)! + box.delivery.slotMinutes,
      }
    : null;
}

export async function getOpenWeek(db: Pool, now: Date): Promise<OpenWeek | null> {
  // Les indices 2 et 3 sont réservés aux commandes payées : ils ne sont jamais lus ici.
  const { rows } = await db.query(
    `select id, date_livraison::text as day, cloture_a, capacite_totale, prix, allergenes,
       nullif(indice_1, '') as c1
     from weeks where cloture_a > $1 order by cloture_a limit 1`,
    [now],
  );
  const week = rows[0];
  if (!week) return null;

  const slots = await db.query(
    `select s.id, to_char(s.heure, 'HH24"h"MI') as time, s.capacite,
       coalesce(sum(o.quantite), 0)::int as taken
     from slots s left join orders o on o.slot_id = s.id and ${holdsPlace(2)}
     where s.week_id = $1 and s.ouvert group by s.id order by s.heure`,
    [week.id, now],
  );
  const taken = slots.rows.reduce((sum, s) => sum + s.taken, 0);
  const remaining = Math.max(0, week.capacite_totale - taken);

  return {
    id: week.id,
    deliveryDate: week.day,
    closesAt: week.cloture_a,
    price: week.prix,
    allergens: week.allergenes,
    clues: [week.c1, null, null],
    stock: week.capacite_totale,
    remaining,
    slots: slots.rows.map((s) => ({
      id: s.id,
      time: s.time,
      remaining: Math.max(0, Math.min(s.capacite - s.taken, remaining)),
    })),
  };
}

async function transaction<T>(db: Pool, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/** Box encore libres pour la semaine et le créneau. À appeler après avoir verrouillé la semaine. */
async function placeLeft(client: PoolClient, weekId: number, slotId: number, now: Date) {
  const taken = (column: string) =>
    `(select coalesce(sum(quantite), 0) from orders where ${column} and ${holdsPlace(3)})`;
  const { rows } = await client.query(
    `select
       (w.capacite_totale - ${taken("week_id = w.id")})::int as week,
       (s.capacite - ${taken("slot_id = s.id")})::int as slot
     from weeks w join slots s on s.week_id = w.id
     where w.id = $1 and s.id = $2 and s.ouvert`,
    [weekId, slotId, now],
  );
  return rows[0] as { week: number; slot: number } | undefined;
}

export type ReservationError =
  | "closed"
  | "allergy"
  | "sold_out"
  | "slot_full"
  | "pending"
  | "too_many";

export type Reservation =
  | { ok: true; orderId: string; amount: number }
  | { ok: false; error: ReservationError };

export async function createReservation(
  db: Pool,
  input: OrderInput,
  context: { now: Date; ipHash: string; provider: string },
): Promise<Reservation> {
  const { now, ipHash, provider } = context;

  return transaction(db, async (client): Promise<Reservation> => {
    const refuse = (error: ReservationError) => ({ ok: false, error }) as const;

    // Le verrou met les réservations d'une même semaine à la file : pas de survente.
    const { rows } = await client.query(
      "select prix, allergenes, cloture_a from weeks where id = $1 for update",
      [input.weekId],
    );
    const week = rows[0];
    if (!week || week.cloture_a <= now) return refuse("closed");
    if (conflicts(input.allergies, input.otherAllergy, week.allergenes).length > 0) {
      return refuse("allergy");
    }

    const pending = await client.query(
      `select
         count(*) filter (where c.telephone = $1)::int as phone,
         count(*) filter (where o.ip_hash = $2)::int as ip
       from orders o join customers c on c.id = o.customer_id
       where o.statut = 'en_attente' and o.expire_a > $3`,
      [input.phone, ipHash, now],
    );
    if (pending.rows[0].phone > 0) return refuse("pending");
    if (pending.rows[0].ip >= MAX_PENDING_PER_IP) return refuse("too_many");

    const left = await placeLeft(client, input.weekId, input.slotId, now);
    if (!left) return refuse("slot_full");
    if (left.week < input.quantity) return refuse("sold_out");
    if (left.slot < input.quantity) return refuse("slot_full");

    const amount: number = week.prix * input.quantity;
    const customer = await client.query(
      "insert into customers (prenom, nom, email, telephone) values ($1, $2, $3, $4) returning id",
      [input.firstName, input.lastName, input.email, input.phone],
    );
    const order = await client.query(
      `insert into orders (week_id, slot_id, customer_id, allergies, allergie_autre, adresse,
         latitude, longitude, numero_paiement, operateur, montant, ip_hash, expire_a, cree_le, quantite)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       returning id`,
      [
        input.weekId,
        input.slotId,
        customer.rows[0].id,
        input.allergies,
        input.otherAllergy,
        input.address,
        input.position?.latitude ?? null,
        input.position?.longitude ?? null,
        input.payPhone ?? input.phone,
        input.operator,
        amount,
        ipHash,
        new Date(now.getTime() + HOLD_MINUTES * 60_000),
        now,
        input.quantity,
      ],
    );
    const orderId: string = order.rows[0].id;
    await client.query(
      "insert into payments (order_id, prestataire, reference) values ($1, $2, $3)",
      [orderId, provider, orderId],
    );
    return { ok: true, orderId, amount };
  });
}

export type PaymentResult = {
  provider: string;
  reference: string;
  success: boolean;
  amount: number;
  payload: unknown;
};

export type PaymentOutcome = "confirmed" | "failed" | "to_refund" | "duplicate" | "unknown";

/** Seul point qui confirme une commande. Un même webhook reçu deux fois ne change rien. */
export async function recordPaymentResult(
  db: Pool,
  result: PaymentResult,
  now: Date,
): Promise<PaymentOutcome> {
  return transaction(db, async (client): Promise<PaymentOutcome> => {
    const found = await client.query(
      `select p.id, o.week_id from payments p join orders o on o.id = p.order_id
       where p.prestataire = $1 and p.reference = $2`,
      [result.provider, result.reference],
    );
    if (!found.rows[0]) return "unknown";
    const { id: paymentId, week_id: weekId } = found.rows[0];

    // Même ordre de verrouillage que la réservation : la semaine d'abord.
    const week = await client.query("select cloture_a from weeks where id = $1 for update", [weekId]);
    const { rows } = await client.query(
      `select p.statut as payment, o.id as order_id, o.statut, o.slot_id, o.montant, o.expire_a, o.quantite
       from payments p join orders o on o.id = p.order_id where p.id = $1`,
      [paymentId],
    );
    const row = rows[0];
    if (row.payment === "reussi" || (row.payment === "echoue" && !result.success)) {
      return "duplicate";
    }

    await client.query("update payments set statut = $2, payload_webhook = $3 where id = $1", [
      paymentId,
      result.success ? "reussi" : "echoue",
      JSON.stringify(result.payload),
    ]);

    if (!result.success) {
      await client.query(
        "update orders set statut = 'echoue' where id = $1 and statut = 'en_attente'",
        [row.order_id],
      );
      return "failed";
    }

    // Confirmation tardive : on n'accepte que s'il reste de la place et avant la clôture.
    let accepted = result.amount === row.montant;
    if (accepted && !(row.statut === "en_attente" && row.expire_a > now)) {
      const left = await placeLeft(client, weekId, row.slot_id, now);
      accepted = week.rows[0].cloture_a > now && !!left && left.week >= row.quantite && left.slot >= row.quantite;
    }

    if (!accepted) {
      await client.query("update orders set statut = 'annule' where id = $1", [row.order_id]);
      return "to_refund";
    }
    await client.query(
      "update orders set statut = 'paye', paye_le = $2, code_livraison = $3 where id = $1",
      [row.order_id, now, String(randomInt(10_000)).padStart(4, "0")],
    );
    return "confirmed";
  });
}

export type OrderStatus =
  | { status: "pending" | "failed" | "expired" | "refund" | "unknown" }
  | {
      status: "paid";
      time: string;
      deliveryDate: string;
      quantity: number;
      code: string;
      clue: string | null;
      /** Heure à laquelle l'indice 3 arrive. */
      clue3At: string;
    };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getOrderStatus(db: Pool, orderId: string, now: Date): Promise<OrderStatus> {
  if (!UUID.test(orderId)) return { status: "unknown" };
  const { rows } = await db.query(
    `select o.statut, o.expire_a, o.quantite, o.code_livraison, to_char(s.heure, 'HH24"h"MI') as time,
       w.date_livraison::text as day, nullif(w.indice_2, '') as clue, p.statut as payment
     from orders o join slots s on s.id = o.slot_id join weeks w on w.id = o.week_id
       join payments p on p.order_id = o.id
     where o.id = $1`,
    [orderId],
  );
  const order = rows[0];
  if (!order) return { status: "unknown" };

  if (order.statut === "paye" || order.statut === "livre") {
    return {
      status: "paid",
      time: order.time,
      deliveryDate: order.day,
      quantity: order.quantite,
      clue3At: clue3Time(order.time),
      code: order.code_livraison,
      clue: order.clue,
    };
  }
  if (order.statut === "echoue") return { status: "failed" };
  if (order.statut === "annule") return { status: order.payment === "reussi" ? "refund" : "failed" };
  return { status: order.expire_a > now ? "pending" : "expired" };
}
