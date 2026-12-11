// Espace équipe : préparer la semaine, suivre les commandes, valider les livraisons.
import { createHash, randomBytes } from "node:crypto";
import type { Pool } from "pg";
import { box } from "@/config/box";
import { normalizeEmail } from "./accounts";
import { allergenLabel, cleanAllergens, conflicts, type AllergyId } from "./allergies";
import {
  defaultTimetable,
  fromLocalInput,
  MAX_SLOTS,
  slotStarts,
  toLocalInput,
  toMinutes,
  toTime,
} from "./schedule";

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

/** Étapes d'une commande payée. La dernière ne s'atteint qu'avec le code du client. */
export const STAGES = ["À préparer", "Prête", "En route", "Livrée"] as const;
export const DELIVERED = STAGES.length - 1;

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
  quantity: number;
  amount: number;
  stage: number;
  delivered: boolean;
};

export type TeamSlot = { id: number; time: string; capacity: number; held: number };

export type Dashboard = {
  week: {
    id: number;
    deliveryDate: string;
    /** Heure du lieu, au format des champs date et heure. */
    closesAt: string;
    start: string;
    end: string;
    /** Des box sont réservées : jour et heures de livraison ne changent plus. */
    locked: boolean;
    dish: string;
    description: string;
    ingredients: string;
    price: number;
    capacity: number;
    allergens: string[];
    allergensAi: boolean;
    photoVersion: number | null;
    clues: [string, string, string];
  };
  confirmed: number;
  delivered: number;
  pending: number;
  slots: TeamSlot[];
  orders: TeamOrder[];
  refunds: { id: string; name: string; phone: string; amount: number }[];
};

export type Client = {
  email: string;
  name: string;
  phone: string;
  address: string;
  orders: number;
  boxes: number;
  spent: number;
  /** Jour de la dernière livraison commandée. */
  lastDelivery: string;
};

/** Un client par e-mail, avec ses commandes payées. Les coordonnées sont les plus récentes. */
export async function listClients(db: Pool): Promise<Client[]> {
  const { rows } = await db.query(
    `select lower(c.email) as email,
       (array_agg(c.prenom || ' ' || c.nom order by o.paye_le desc))[1] as name,
       (array_agg(c.telephone order by o.paye_le desc))[1] as phone,
       (array_agg(o.adresse order by o.paye_le desc))[1] as address,
       count(*)::int as orders, sum(o.quantite)::int as boxes, sum(o.montant)::int as spent,
       max(w.date_livraison)::text as "lastDelivery"
     from orders o join customers c on c.id = o.customer_id join weeks w on w.id = o.week_id
     where o.statut in ('paye', 'livre')
     group by lower(c.email)
     order by max(o.paye_le) desc
     limit 1000`,
  );
  return rows;
}

export async function listWeeks(db: Pool): Promise<{ id: number; deliveryDate: string }[]> {
  const { rows } = await db.query(
    `select id, date_livraison::text as "deliveryDate" from weeks order by date_livraison desc limit 6`,
  );
  return rows;
}

/** Sans `weekId` : la prochaine livraison à servir (celui du jour reste affiché le soir de la livraison). */
export async function getDashboard(db: Pool, weekId: number | null, now: Date): Promise<Dashboard | null> {
  const found = await db.query(
    `select id, date_livraison::text as day, cloture_a, plat_secret, description, ingredients, prix, capacite_totale, allergenes, allergenes_ia,
       case when photo is not null then photo_version end as photo_version,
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
      `select s.id, to_char(s.heure, 'HH24"h"MI') as time, s.capacite as capacity, coalesce(sum(o.quantite), 0)::int as held
       from slots s left join orders o on o.slot_id = s.id and ${holds}
       where s.week_id = $1 and s.ouvert group by s.id order by s.heure`,
      [week.id, now],
    ),
    db.query(
      `select o.id, o.slot_id, o.statut, o.adresse, o.latitude, o.longitude, o.allergies, o.allergie_autre, o.quantite, o.montant, o.etape,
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

  const list: TeamOrder[] = orders.rows.map((o) => ({
    id: o.id,
    slotId: o.slot_id,
    name: `${o.prenom} ${o.nom}`,
    phone: o.telephone,
    address: o.adresse,
    position: o.latitude === null ? null : { latitude: o.latitude, longitude: o.longitude },
    allergies: (o.allergies as AllergyId[])
      .filter((a) => a !== "aucune")
      .map((a) => (a === "autre" ? o.allergie_autre : allergenLabel(a))),
    danger: conflicts(o.allergies, o.allergie_autre, week.allergenes).length > 0,
    quantity: o.quantite,
    amount: o.montant,
    stage: o.statut === "livre" ? DELIVERED : o.etape,
    delivered: o.statut === "livre",
  }));
  const boxes = (orders: TeamOrder[]) => orders.reduce((sum, o) => sum + o.quantity, 0);

  return {
    week: {
      id: week.id,
      deliveryDate: week.day,
      closesAt: toLocalInput(week.cloture_a),
      start: slots.rows[0]?.time.replace("h", ":") ?? "",
      end: slots.rows[0] ? toTime(toMinutes(slots.rows.at(-1).time.replace("h", ":"))! + box.delivery.slotMinutes) : "",
      locked: slots.rows.some((s) => s.held > 0),
      dish: week.plat_secret,
      description: week.description,
      ingredients: week.ingredients,
      price: week.prix,
      capacity: week.capacite_totale,
      allergens: week.allergenes,
      allergensAi: week.allergenes_ia,
      photoVersion: week.photo_version,
      clues: [week.indice_1, week.indice_2, week.indice_3],
    },
    confirmed: boxes(list),
    delivered: boxes(list.filter((o) => o.delivered)),
    pending: pending.rows[0].total,
    slots: slots.rows,
    orders: list,
    refunds: refunds.rows,
  };
}

/** La semaine suivante reprend les réglages de la dernière, sept jours plus tard. */
export async function nextTimetable(
  db: Pool,
  now: Date,
): Promise<{ day: string; closesAt: Date; times: string[]; stock: number; price: number }> {
  const { rows } = await db.query(
    `select w.date_livraison::text as day, w.cloture_a, w.capacite_totale, w.prix,
       array(select to_char(heure, 'HH24:MI') from slots where week_id = w.id and ouvert order by heure) as times
     from weeks w order by w.date_livraison desc limit 1`,
  );
  const last = rows[0];
  if (!last) {
    const { day, closesAt, start, end } = defaultTimetable(now);
    return { day, closesAt, times: slotStarts(start, end), stock: box.weeklyStock, price: box.priceXof };
  }
  const WEEK = 7 * 86_400_000;
  let weeks = 1;
  while (last.cloture_a.getTime() + weeks * WEEK <= now.getTime()) weeks++;
  return {
    day: new Date(Date.parse(`${last.day}T12:00:00Z`) + weeks * WEEK).toISOString().slice(0, 10),
    closesAt: new Date(last.cloture_a.getTime() + weeks * WEEK),
    times: last.times,
    stock: last.capacite_totale,
    price: last.prix,
  };
}

/** Le stock de la semaine, réparti à parts égales entre les créneaux. */
const shareStock = (stock: number, count: number) =>
  Array.from({ length: count }, (_, i) => Math.floor(stock / count) + (i < stock % count ? 1 : 0));

/** Bornes acceptées par FeexPay. */
export const MIN_PRICE = 100;
export const MAX_PRICE = 1_000_000;

/** Crée la semaine avec les valeurs de départ ; le plat et les indices se remplissent ensuite. */
export async function createWeek(db: Pool, now: Date): Promise<number> {
  const { day, closesAt, times, stock, price } = await nextTimetable(db, now);
  const { rows } = await db.query(
    `with semaine as (
       insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix)
       values ($1::date, 'À définir', $2, $3, $4)
       returning id
     ), creneaux as (
       insert into slots (week_id, heure, capacite)
       select semaine.id, c.heure, c.capacite from semaine, unnest($5::time[], $6::int[]) as c (heure, capacite)
     )
     select id from semaine`,
    [day, closesAt, stock, price, times, shareStock(stock, times.length)],
  );
  return rows[0].id;
}

export type WeekInput = {
  /** Jour de livraison « 2026-12-14 », fermeture « 2026-12-14T12:30 », heures « 18:00 ». */
  day: string;
  closesAt: string;
  start: string;
  end: string;
  dish: string;
  description: string;
  ingredients: string;
  clues: [string, string, string];
  allergens: string[];
  allergensAi: boolean;
  /** Nombre de box mises en vente. */
  stock: number;
  /** Les commandes déjà passées gardent leur montant. */
  price: number;
  slots: { id: number; capacity: number }[];
};

/** Renvoie un message d'erreur, ou `""` si la semaine est enregistrée. */
export async function updateWeek(db: Pool, weekId: number, input: WeekInput, now: Date): Promise<string> {
  const allergens = cleanAllergens(input.allergens);
  const count = (n: number) => Number.isInteger(n) && n >= 0 && n <= box.maxStock;
  if (!input.dish.trim() || input.dish.length > 120) return "Nomme le plat (120 caractères au plus).";
  if (input.description.length > 600) return "La description dépasse 600 caractères.";
  if (input.ingredients.length > 600) return "Les ingrédients dépassent 600 caractères.";
  if (input.clues.some((c) => c.length > 160)) return "Un indice dépasse 160 caractères.";
  if (!allergens) return "Un allergène est trop long, ou la liste est trop grande.";
  if (!Number.isInteger(input.price) || input.price < MIN_PRICE || input.price > MAX_PRICE) {
    return `Le prix va de ${MIN_PRICE} à ${MAX_PRICE} F, sans centimes.`;
  }
  if (!count(input.stock) || input.stock === 0) return `Le stock va de 1 à ${box.maxStock} box.`;
  if (!input.slots.every((s) => count(s.capacity))) return "Nombre de places invalide.";

  const step = box.delivery.slotMinutes;
  const start = toMinutes(input.start);
  const end = toMinutes(input.end);
  const closesAt = fromLocalInput(input.closesAt);
  if (!fromLocalInput(`${input.day}T00:00`)) return "Choisis le jour de livraison.";
  if (start === null || end === null || start % step || end % step || end <= start || end - start > MAX_SLOTS * step) {
    return `Les heures de livraison vont par demi-heures, ${(MAX_SLOTS * step) / 60} heures au plus.`;
  }
  if (!closesAt) return "Choisis la fermeture des réservations.";
  if (closesAt > fromLocalInput(`${input.day}T${input.start}`)!) return "Les réservations doivent fermer avant la livraison.";
  const times = slotStarts(start, end);

  const client = await db.connect();
  try {
    await client.query("begin");
    // Même verrou que la réservation : un créneau ne passe jamais sous les places déjà prises.
    const week = await client.query(
      "select date_livraison::text as day, capacite_totale from weeks where id = $1 for update",
      [weekId],
    );
    const taken = await client.query(
      `select slot_id, sum(quantite)::int as held from orders
       where week_id = $1 and (statut in ('paye', 'livre') or (statut = 'en_attente' and expire_a > $2))
       group by slot_id`,
      [weekId, now],
    );
    const held = new Map<number, number>(taken.rows.map((r) => [r.slot_id, r.held]));

    const current = await client.query(
      "select id, capacite, to_char(heure, 'HH24:MI') as time from slots where week_id = $1 and ouvert order by heure",
      [weekId],
    );
    const dayChanged = week.rows[0]?.day !== input.day;
    const hoursChanged = current.rows.map((r) => r.time).join() !== times.join();

    // Stock changé sans toucher aux places : on les répartit à nouveau.
    const untouched = input.slots.every((s) => current.rows.some((c) => c.id === s.id && c.capacite === s.capacity));
    const reshare = hoursChanged || (week.rows[0]?.capacite_totale !== input.stock && untouched);
    const slots = reshare
      ? current.rows.map((c, i) => ({ id: c.id as number, capacity: shareStock(input.stock, current.rows.length)[i] }))
      : input.slots;
    const reserved = [...held.values()].reduce((sum, n) => sum + n, 0);

    let error = week.rows[0] ? "" : "Semaine introuvable.";
    if (!error && input.stock < reserved) error = `${reserved} box sont déjà réservées : le stock ne peut pas descendre en dessous.`;
    if (!error && (dayChanged || hoursChanged) && held.size > 0) {
      error = "Des box sont déjà réservées : le jour et les heures de livraison ne changent plus.";
    }
    if (!error && dayChanged) {
      const other = await client.query("select 1 from weeks where date_livraison = $1", [input.day]);
      if (input.day < localDay(now)) error = "Ce jour de livraison est déjà passé.";
      else if (other.rowCount) error = "Une autre semaine est déjà prévue ce jour-là.";
    }
    if (!error && !hoursChanged && slots.some((s) => s.capacity < (held.get(s.id) ?? 0))) {
      error = "Un créneau a déjà plus de commandes que ce nombre de places.";
    }
    if (error) {
      await client.query("rollback");
      return error;
    }

    await client.query(
      `update weeks set plat_secret = $2, indice_1 = $3, indice_2 = $4, indice_3 = $5,
         allergenes = $6, prix = $7, capacite_totale = $8, description = $9, ingredients = $10,
         date_livraison = $11, cloture_a = $12, allergenes_ia = $13 where id = $1`,
      [weekId, input.dish.trim(), ...input.clues.map((c) => c.trim()), allergens, input.price,
        input.stock, input.description.trim(), input.ingredients.trim(), input.day, closesAt, input.allergensAi],
    );
    if (hoursChanged) {
      // Nouveaux créneaux : les places saisies ne leur correspondent plus.
      await client.query("update slots set ouvert = false where week_id = $1", [weekId]);
      await client.query(
        `insert into slots (week_id, heure, capacite)
         select $1, c.heure, c.capacite from unnest($2::time[], $3::int[]) as c (heure, capacite)
         on conflict (week_id, heure) do update set capacite = excluded.capacite, ouvert = true`,
        [weekId, times, shareStock(input.stock, times.length)],
      );
      await client.query(
        "delete from slots s where s.week_id = $1 and not s.ouvert and not exists (select 1 from orders where slot_id = s.id)",
        [weekId],
      );
    } else {
      for (const slot of slots) {
        await client.query("update slots set capacite = $3 where id = $1 and week_id = $2", [slot.id, weekId, slot.capacity]);
      }
    }
    const offered = await client.query("select sum(capacite)::int as total from slots where week_id = $1 and ouvert", [weekId]);
    if (offered.rows[0].total < input.stock) {
      await client.query("rollback");
      return `Les créneaux doivent offrir au moins ${input.stock} places au total.`;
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

/** Avance ou recule une commande payée dans la préparation. */
export async function moveOrder(db: Pool, orderId: string, stage: number): Promise<boolean> {
  if (!Number.isInteger(stage) || stage < 0 || stage >= DELIVERED) return false;
  const { rowCount } = await db.query("update orders set etape = $2 where id::text = $1 and statut = 'paye'", [
    orderId,
    stage,
  ]);
  return rowCount === 1;
}

/** La livraison n'est validée qu'avec le code du client. */
export async function validateDelivery(db: Pool, orderId: string, code: string): Promise<boolean> {
  const { rowCount } = await db.query(
    "update orders set statut = 'livre' where id::text = $1 and statut = 'paye' and code_livraison = $2",
    [orderId, code],
  );
  return rowCount === 1;
}
