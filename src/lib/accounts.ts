// Comptes sans mot de passe : créés à la commande, retrouvés par un code envoyé par e-mail.
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Pool } from "pg";
import type { Details, Operator } from "./order-input";
import { served } from "./dishes";
import { clue3Time, publishedClue3 } from "./orders";
import { weekdayOf } from "./schedule";

export const SESSION_DAYS = 90;
export const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const RESEND_SECONDS = 60;
const CODES_PER_HOUR = 5;
const CODES_PER_HOUR_PER_IP = 20;

export type Account = { id: number; email: string; firstName: string; lastName: string; hasPhoto: boolean };

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const inMinutes = (now: Date, minutes: number) => new Date(now.getTime() + minutes * 60_000);

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

async function createSession(db: Pool, accountId: number, now: Date): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.query("insert into sessions (jeton_hash, account_id, expire_a) values ($1, $2, $3)", [
    sha256(token),
    accountId,
    inMinutes(now, SESSION_DAYS * 24 * 60),
  ]);
  return token;
}

export async function getSessionAccount(db: Pool, token: string, now: Date): Promise<Account | null> {
  const { rows } = await db.query(
    `select a.id, a.email, a.prenom, a.nom, a.photo is not null as has_photo
     from sessions s join accounts a on a.id = s.account_id
     where s.jeton_hash = $1 and s.expire_a > $2`,
    [sha256(token), now],
  );
  const a = rows[0];
  return a ? { id: a.id, email: a.email, firstName: a.prenom, lastName: a.nom, hasPhoto: a.has_photo } : null;
}

export async function endSession(db: Pool, token: string): Promise<void> {
  await db.query("delete from sessions where jeton_hash = $1", [sha256(token)]);
}

/** Ce que le formulaire reprend pour un client connecté. */
export async function getCheckoutDetails(db: Pool, accountId: number): Promise<Details | null> {
  const { rows } = await db.query(
    `select email, prenom, nom, telephone, adresse, latitude, longitude, operateur, numero_paiement
     from accounts where id = $1`,
    [accountId],
  );
  const a = rows[0];
  if (!a) return null;
  return {
    email: a.email,
    firstName: a.prenom,
    lastName: a.nom,
    phone: a.telephone,
    payPhone: a.numero_paiement,
    operator: a.operateur as Operator,
    address: a.adresse,
    position: a.latitude === null ? null : { latitude: a.latitude, longitude: a.longitude },
  };
}

/**
 * Rattache une commande à un compte. Saisir l'e-mail d'un autre ne doit rien ouvrir :
 * une session n'est donnée que pour un compte créé à l'instant (le jeton est alors renvoyé),
 * et seul le titulaire change les infos reprises à la commande suivante.
 */
export async function attachOrder(
  db: Pool,
  orderId: string,
  buyer: Details,
  sessionAccountId: number | null,
  now: Date,
): Promise<string | null> {
  const email = normalizeEmail(buyer.email);
  const created = await db.query(
    `insert into accounts (email, prenom, nom, telephone) values ($1, $2, $3, $4)
     on conflict (email) do nothing returning id`,
    [email, buyer.firstName, buyer.lastName, buyer.phone],
  );
  let accountId: number | undefined = created.rows[0]?.id;
  const token = accountId ? await createSession(db, accountId, now) : null;

  if (!accountId) {
    const { rows } = await db.query("select id, verifie_le from accounts where email = $1", [email]);
    // Compte non vérifié ouvert ailleurs : la commande attendra le code envoyé par e-mail.
    if (rows[0].id !== sessionAccountId && !rows[0].verifie_le) return null;
    accountId = rows[0].id;
  }
  await db.query("update orders set account_id = $2 where id = $1", [orderId, accountId]);
  if (token || accountId === sessionAccountId) {
    await db.query(
      `update accounts set telephone = $2, adresse = $3, latitude = $4, longitude = $5,
         operateur = $6, numero_paiement = $7 where id = $1`,
      [accountId, buyer.phone, buyer.address, buyer.position?.latitude ?? null,
        buyer.position?.longitude ?? null, buyer.operator, buyer.payPhone],
    );
  }
  return token;
}

/** Enregistre un code pour `key`. `null` : trop de demandes, il faut patienter. */
export async function issueCode(db: Pool, key: string, ipHash: string, now: Date): Promise<string | null> {
  const hourAgo = inMinutes(now, -60);
  const fromIp = await db.query(
    "select coalesce(sum(envois), 0)::int as total from login_codes where ip_hash = $1 and fenetre_debut > $2",
    [ipHash, hourAgo],
  );
  if (fromIp.rows[0].total >= CODES_PER_HOUR_PER_IP) return null;

  const code = String(randomInt(1_000_000)).padStart(6, "0");
  // Une seule requête : deux demandes simultanées ne contournent pas la limite.
  const stored = await db.query(
    `insert into login_codes as c (email, code_hash, expire_a, fenetre_debut, envoye_le, ip_hash)
     values ($1, $2, $3, $4, $4, $5)
     on conflict (email) do update set
       code_hash = excluded.code_hash, expire_a = excluded.expire_a, essais = 0,
       envoye_le = excluded.envoye_le, ip_hash = excluded.ip_hash,
       envois = case when c.fenetre_debut > $6 then c.envois + 1 else 1 end,
       fenetre_debut = case when c.fenetre_debut > $6 then c.fenetre_debut else $4 end
     where c.envoye_le <= $7 and (c.fenetre_debut <= $6 or c.envois < $8)
     returning email`,
    [key, sha256(`${key}:${code}`), inMinutes(now, CODE_MINUTES), now, ipHash, hourAgo,
      inMinutes(now, -RESEND_SECONDS / 60), CODES_PER_HOUR],
  );
  return stored.rows[0] ? code : null;
}

/** Vrai une seule fois, pour le bon code, avant expiration et dans la limite des essais. */
export async function consumeCode(db: Pool, key: string, code: string, now: Date): Promise<boolean> {
  const { rows } = await db.query(
    `update login_codes set essais = essais + 1
     where email = $1 and expire_a > $2 and essais < $3 returning code_hash`,
    [key, now, MAX_TRIES],
  );
  if (!rows[0]) return false;
  if (!timingSafeEqual(Buffer.from(rows[0].code_hash), Buffer.from(sha256(`${key}:${code}`)))) return false;

  // L'expiration immédiate rend le code inutilisable sans effacer le compteur d'envois.
  await db.query("update login_codes set expire_a = $2 where email = $1", [key, now]);
  return true;
}

export type CodeRequest =
  | { status: "wait" }
  /** `code` : à envoyer ; `null` si aucun compte n'a cet e-mail (l'écran reste le même). */
  | { status: "ok"; code: string | null };

export async function requestLoginCode(db: Pool, rawEmail: string, ipHash: string, now: Date): Promise<CodeRequest> {
  const email = normalizeEmail(rawEmail);
  const code = await issueCode(db, email, ipHash, now);
  if (!code) return { status: "wait" };

  const known = await db.query("select 1 from accounts where email = $1", [email]);
  return { status: "ok", code: known.rows[0] ? code : null };
}

/** Renvoie le jeton de session, ou `null` si le code est faux, expiré ou trop essayé. */
export async function verifyLoginCode(db: Pool, rawEmail: string, code: string, now: Date): Promise<string | null> {
  const email = normalizeEmail(rawEmail);
  if (!(await consumeCode(db, email, code, now))) return null;

  const account = await db.query("select id, verifie_le from accounts where email = $1", [email]);
  if (!account.rows[0]) return null;
  const { id, verifie_le: verified } = account.rows[0];
  if (!verified) {
    // Première preuve de propriété : les sessions ouvertes avant sont fermées.
    await db.query("delete from sessions where account_id = $1", [id]);
    await db.query("update accounts set verifie_le = $2 where id = $1", [id, now]);
  }
  await db.query(
    `update orders o set account_id = $1 from customers c
     where c.id = o.customer_id and o.account_id is null and lower(c.email) = $2`,
    [id, email],
  );
  return createSession(db, id, now);
}

export type AccountOrder = {
  id: string;
  deliveryDate: string;
  time: string;
  quantity: number;
  status: "paid" | "delivered" | "pending";
  code: string | null;
  /** Indices 1 à 3 (`null` : pas encore publié). Rien tant que la box n'est pas payée. */
  clues: (string | null)[] | null;
  /** « lundi à 17h30 » : quand l'indice 3 arrive. */
  clue3At: string;
  /** Nom et photo : `null` tant que la livraison de la semaine n'est pas terminée. */
  dish: string | null;
  photo: { weekId: number; version: number } | null;
};

/** Commandes utiles au client : payées, livrées ou en cours de paiement. */
export async function listOrders(db: Pool, accountId: number, now: Date): Promise<AccountOrder[]> {
  const { rows } = await db.query(
    `select o.id, o.statut, o.code_livraison, w.date_livraison::text as day,
       to_char(s.heure, 'HH24"h"MI') as time,
       o.quantite,
       nullif(w.indice_1, '') as c1, nullif(w.indice_2, '') as c2, ${publishedClue3(2)} as c3,
       w.id as week_id,
       case when ${served(2)} then nullif(nullif(w.plat_secret, 'À définir'), 'Plat à définir') end as dish,
       case when ${served(2)} and w.photo is not null then w.photo_version end as photo_version
     from orders o join slots s on s.id = o.slot_id join weeks w on w.id = o.week_id
     where o.account_id = $1
       and (o.statut in ('paye', 'livre') or (o.statut = 'en_attente' and o.expire_a > $2))
     order by w.date_livraison desc, o.cree_le desc limit 20`,
    [accountId, now],
  );
  return rows.map((o) => {
    const pending = o.statut === "en_attente";
    return {
      id: o.id,
      deliveryDate: o.day,
      time: o.time,
      quantity: o.quantite,
      status: pending ? "pending" : o.statut === "livre" ? "delivered" : "paid",
      code: pending ? null : o.code_livraison,
      clues: pending ? null : [o.c1, o.c2, o.c3],
      dish: o.dish,
      photo: o.photo_version === null ? null : { weekId: o.week_id, version: o.photo_version },
      clue3At: `${weekdayOf(o.day)} à ${clue3Time(o.time)}`,
    };
  });
}

export type MyClues = { day: string; clues: (string | null)[]; clue3Time: string };

/**
 * Indices de la prochaine box payée par ce client, jusqu'au soir de la livraison : les commandes
 * ferment avant l'indice 3, il faut donc le montrer même quand la semaine suivante est ouverte.
 */
export async function getMyClues(db: Pool, accountId: number, now: Date): Promise<MyClues | null> {
  const { rows } = await db.query(
    `select w.date_livraison::text as day, to_char(s.heure, 'HH24"h"MI') as time,
       nullif(w.indice_1, '') as c1, nullif(w.indice_2, '') as c2, ${publishedClue3(2)} as c3
     from orders o join slots s on s.id = o.slot_id join weeks w on w.id = o.week_id
     where o.account_id = $1 and o.statut in ('paye', 'livre')
       and (w.date_livraison + 1)::timestamp at time zone 'Africa/Porto-Novo' > $2
     order by w.date_livraison, s.heure limit 1`,
    [accountId, now],
  );
  const order = rows[0];
  return order ? { day: order.day, clues: [order.c1, order.c2, order.c3], clue3Time: clue3Time(order.time) } : null;
}

export const MAX_PHOTO_BYTES = 100_000;

/** Le navigateur réduit la photo en JPEG ; le serveur vérifie le poids et la signature. */
export async function savePhoto(db: Pool, accountId: number, photo: Buffer): Promise<boolean> {
  const jpeg = photo.length > 3 && photo[0] === 0xff && photo[1] === 0xd8 && photo[2] === 0xff;
  if (!jpeg || photo.length > MAX_PHOTO_BYTES) return false;
  await db.query("update accounts set photo = $2 where id = $1", [accountId, photo]);
  return true;
}

export async function getPhoto(db: Pool, accountId: number): Promise<Buffer | null> {
  const { rows } = await db.query("select photo from accounts where id = $1", [accountId]);
  return rows[0]?.photo ?? null;
}
