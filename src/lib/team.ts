// Espace équipe : préparer la semaine, suivre les commandes, valider les livraisons.
import { createHash, randomBytes } from "node:crypto";
import type { Pool } from "pg";
import { box } from "@/config/box";
import { normalizeEmail } from "./accounts";
import { ALLERGIES, conflicts, type AllergyId } from "./allergies";
import { nextCutoff } from "./schedule";

export const TEAM_SESSION_HOURS = 12;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const localDay = (date: Date) => new Date(date.getTime() + box.utcOffsetMinutes * 60_000).toISOString().slice(0, 10);

/** La liste vient de `ADMIN_EMAILS` : retirer un e-mail ferme aussitôt son accès. */
export function isTeamEmail(email: string, list = process.env.ADMIN_EMAILS ?? ""): boolean {
  return list.split(",").map(normalizeEmail).filter(Boolean).includes(normalizeEmail(email));
}

export async function createTeamSession(db: Pool, email: string, now: Date): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.query("insert into team_sessions (jeton_hash, email, expire_a) values ($1, $2, $3)", [
    sha256(token),
    normalizeEmail(email),
    new Date(now.getTime() + TEAM_SESSION_HOURS * 3_600_000),
  ]);
  return token;
}

export async function getTeamEmail(db: Pool, token: string, now: Date): Promise<string | null> {
  const { rows } = await db.query("select email from team_sessions where jeton_hash = $1 and expire_a > $2", [
    sha256(token),
    now,
  ]);
  return rows[0] && isTeamEmail(rows[0].email) ? rows[0].email : null;
}

export async function endTeamSession(db: Pool, token: string): Promise<void> {
  await db.query("delete from team_sessions where jeton_hash = $1", [sha256(token)]);
}

export type TeamOrder = {
  id: string;
  slotId: number;
  name: string;
  phone: string;
  address: string;
  position: { latitude: number; longitude: number } | null;
  allergies: string[];
  /** Vrai si les allergènes de la box ont changé après la commande. */
  danger: boolean;
  delivered: boolean;
};

export type TeamSlot = { id: number; time: string; capacity: number; held: number };

export type Dashboard = {
  week: {
    id: number;
    deliveryDate: string;
    dish: string;
    description: string;
    price: number;
    capacity: number;
    allergens: string[];
    clues: [string, string, string];
  };
  confirmed: number;
  delivered: number;
  pending: number;
  slots: TeamSlot[];
  orders: TeamOrder[];
  refunds: { id: string; name: string; phone: string; amount: number }[];
};

export async function listWeeks(db: Pool): Promise<{ id: number; deliveryDate: string }[]> {
  const { rows } = await db.query(
    `select id, date_livraison::text as "deliveryDate" from weeks order by date_livraison desc limit 6`,
  );
  return rows;
}

/** Sans `weekId` : le prochain lundi à servir (celui du jour reste affiché le soir de la livraison). */
export async function getDashboard(db: Pool, weekId: number | null, now: Date): Promise<Dashboard | null> {
  const found = await db.query(
    `select id, date_livraison::text as day, plat_secret, description, prix, capacite_totale, allergenes,
       indice_1, indice_2, indice_3
     from weeks
     where ($1::int is null or id = $1)
     order by (date_livraison < $2::date),
       case when date_livraison >= $2::date then date_livraison end,
       date_livraison desc
     limit 1`,
    [weekId, localDay(now)],
  );
  const week = found.rows[0];
  if (!week) return null;

  const holds = "(o.statut in ('paye', 'livre') or (o.statut = 'en_attente' and o.expire_a > $2))";
  const [slots, orders, pending, refunds] = await Promise.all([
    db.query(
      `select s.id, to_char(s.heure, 'HH24"h"MI') as time, s.capacite as capacity, count(o.id)::int as held
       from slots s left join orders o on o.slot_id = s.id and ${holds}
       where s.week_id = $1 group by s.id order by s.heure`,
      [week.id, now],
    ),
    db.query(
      `select o.id, o.slot_id, o.statut, o.adresse, o.latitude, o.longitude, o.allergies, o.allergie_autre,
         c.prenom, c.nom, c.telephone
       from orders o join customers c on c.id = o.customer_id
       where o.week_id = $1 and o.statut in ('paye', 'livre')
       order by o.paye_le`,
      [week.id],
    ),
    db.query(
      "select count(*)::int as total from orders where week_id = $1 and statut = 'en_attente' and expire_a > $2",
      [week.id, now],
    ),
    db.query(
      `select o.id, c.prenom || ' ' || c.nom as name, o.numero_paiement as phone, o.montant as amount
       from orders o join customers c on c.id = o.customer_id join payments p on p.order_id = o.id
       where o.week_id = $1 and o.statut = 'annule' and p.statut = 'reussi'`,
      [week.id],
    ),
  ]);

  const label = (id: string) => ALLERGIES.find((a) => a.id === id)?.label ?? id;
  const list: TeamOrder[] = orders.rows.map((o) => ({
    id: o.id,
    slotId: o.slot_id,
    name: `${o.prenom} ${o.nom}`,
    phone: o.telephone,
    address: o.adresse,
    position: o.latitude === null ? null : { latitude: o.latitude, longitude: o.longitude },
    allergies: (o.allergies as AllergyId[])
      .filter((a) => a !== "aucune")
      .map((a) => (a === "autre" ? o.allergie_autre : label(a))),
    danger: conflicts(o.allergies, o.allergie_autre, week.allergenes).length > 0,
    delivered: o.statut === "livre",
  }));

  return {
    week: {
      id: week.id,
      deliveryDate: week.day,
      dish: week.plat_secret,
      description: week.description,
      price: week.prix,
      capacity: week.capacite_totale,
      allergens: week.allergenes,
      clues: [week.indice_1, week.indice_2, week.indice_3],
    },
    confirmed: list.length,
    delivered: list.filter((o) => o.delivered).length,
    pending: pending.rows[0].total,
    slots: slots.rows,
    orders: list,
    refunds: refunds.rows,
  };
}

/** Premier lundi encore ouvert à la commande et pas encore préparé. */
export async function nextMondayToPrepare(db: Pool, now: Date): Promise<string> {
  const { rows } = await db.query("select date_livraison::text as day from weeks");
  const taken = new Set(rows.map((r) => r.day));
  let cutoff = nextCutoff(now);
  while (taken.has(localDay(cutoff))) cutoff = new Date(cutoff.getTime() + 7 * 86_400_000);
  return localDay(cutoff);
}

/** Bornes acceptées par FeexPay. */
export const MIN_PRICE = 100;
export const MAX_PRICE = 1_000_000;

/** Crée la semaine avec les valeurs de départ ; le plat et les indices se remplissent ensuite. */
export async function createWeek(db: Pool, now: Date): Promise<number> {
  const day = await nextMondayToPrepare(db, now);
  const { rows } = await db.query(
    `with semaine as (
       insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix)
       values ($1::date, 'À définir', ($1::date + time '12:30') at time zone 'Africa/Porto-Novo', $2, $3)
       returning id
     ), creneaux as (
       insert into slots (week_id, heure, capacite)
       select semaine.id, c.heure::time, c.capacite from semaine,
         (values ('18:00', 38), ('18:30', 38), ('19:00', 37), ('19:30', 37)) as c (heure, capacite)
     )
     select id from semaine`,
    [day, box.weeklyStock, box.priceXof],
  );
  return rows[0].id;
}

export type WeekInput = {
  dish: string;
  description: string;
  clues: [string, string, string];
  allergens: string[];
  /** Les commandes déjà passées gardent leur montant. */
  price: number;
  slots: { id: number; capacity: number }[];
};

/** Renvoie un message d'erreur, ou `""` si la semaine est enregistrée. */
export async function updateWeek(db: Pool, weekId: number, input: WeekInput, now: Date): Promise<string> {
  const known = ALLERGIES.map((a) => a.id).filter((id) => id !== "aucune" && id !== "autre") as string[];
  const count = (n: number) => Number.isInteger(n) && n >= 0 && n <= box.weeklyStock;
  if (!input.dish.trim() || input.dish.length > 120) return "Nomme le plat (120 caractères au plus).";
  if (input.description.length > 600) return "La description dépasse 600 caractères.";
  if (input.clues.some((c) => c.length > 160)) return "Un indice dépasse 160 caractères.";
  if (!input.allergens.every((a) => known.includes(a))) return "Allergène inconnu.";
  if (!Number.isInteger(input.price) || input.price < MIN_PRICE || input.price > MAX_PRICE) {
    return `Le prix va de ${MIN_PRICE} à ${MAX_PRICE} F, sans centimes.`;
  }
  if (!input.slots.every((s) => count(s.capacity))) return "Nombre de places invalide.";

  const client = await db.connect();
  try {
    await client.query("begin");
    // Même verrou que la réservation : un créneau ne passe jamais sous les places déjà prises.
    const week = await client.query("select id from weeks where id = $1 for update", [weekId]);
    const taken = await client.query(
      `select slot_id, count(*)::int as held from orders
       where week_id = $1 and (statut in ('paye', 'livre') or (statut = 'en_attente' and expire_a > $2))
       group by slot_id`,
      [weekId, now],
    );
    const held = new Map<number, number>(taken.rows.map((r) => [r.slot_id, r.held]));

    let error = week.rows[0] ? "" : "Semaine introuvable.";
    if (!error && input.slots.some((s) => s.capacity < (held.get(s.id) ?? 0))) {
      error = "Un créneau a déjà plus de commandes que ce nombre de places.";
    }
    if (error) {
      await client.query("rollback");
      return error;
    }

    await client.query(
      `update weeks set plat_secret = $2, indice_1 = $3, indice_2 = $4, indice_3 = $5,
         allergenes = $6, prix = $7, capacite_totale = $8, description = $9 where id = $1`,
      [weekId, input.dish.trim(), ...input.clues.map((c) => c.trim()), input.allergens, input.price,
        box.weeklyStock, input.description.trim()],
    );
    for (const slot of input.slots) {
      await client.query("update slots set capacite = $3 where id = $1 and week_id = $2", [slot.id, weekId, slot.capacity]);
    }
    const offered = await client.query("select sum(capacite)::int as total from slots where week_id = $1", [weekId]);
    if (offered.rows[0].total < box.weeklyStock) {
      await client.query("rollback");
      return `Les créneaux doivent offrir au moins ${box.weeklyStock} places au total.`;
    }
    await client.query("commit");
    return "";
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/** La livraison n'est validée qu'avec le code du client. */
export async function validateDelivery(db: Pool, orderId: string, code: string): Promise<boolean> {
  const { rowCount } = await db.query(
    "update orders set statut = 'livre' where id::text = $1 and statut = 'paye' and code_livraison = $2",
    [orderId, code],
  );
  return rowCount === 1;
}
