// Plats déjà servis et leurs photos. Rien ne sort avant la fin de la livraison :
// le plat de la semaine reste secret, sa photo aussi.
import type { Pool } from "pg";
import { box } from "@/config/box";
import { isAcceptablePhoto } from "./photo";

export type PastDish = { id: number; day: string; dish: string; clue: string | null; photoVersion: number | null };

/** Vrai quand la livraison de la semaine `w` est terminée. `n` numérote le paramètre « maintenant ». */
export const served = (n: number) =>
  `(w.date_livraison + interval '${box.delivery.slotMinutes} minutes'
     + (select max(heure) from slots where week_id = w.id and ouvert)) at time zone 'Africa/Porto-Novo' <= $${n}`;

export const dishPhotoUrl = (weekId: number, version: number) => `/plats/${weekId}/photo?v=${version}`;

/** Du plus récent au plus ancien. Seuls le nom, la photo et l'indice 1 sortent. */
export async function listPastDishes(db: Pool, now: Date): Promise<PastDish[]> {
  const { rows } = await db.query(
    `select w.id, w.date_livraison::text as day, w.plat_secret as dish, nullif(w.indice_1, '') as clue,
       case when w.photo is not null then w.photo_version end as "photoVersion"
     from weeks w
     where w.plat_secret not in ('À définir', 'Plat à définir') and ${served(1)}
     order by w.date_livraison desc limit 12`,
    [now],
  );
  return rows;
}

/** `public` : vrai seulement après la livraison. Avant, seule l'équipe peut voir la photo. */
export async function getDishPhoto(
  db: Pool,
  weekId: number,
  now: Date,
): Promise<{ photo: Buffer; public: boolean } | null> {
  const { rows } = await db.query(
    `select w.photo, coalesce(${served(2)}, false) as public from weeks w where w.id = $1 and w.photo is not null`,
    [weekId, now],
  );
  return rows[0] ?? null;
}

/** Renvoie un message d'erreur, ou `""`. */
export async function saveDishPhoto(db: Pool, weekId: number, photo: Buffer): Promise<string> {
  if (!Number.isSafeInteger(weekId) || !isAcceptablePhoto(photo)) return "Cette image n’a pas pu être enregistrée.";
  const { rowCount } = await db.query(
    "update weeks set photo = $2, photo_version = photo_version + 1 where id = $1",
    [weekId, photo],
  );
  return rowCount ? "" : "Semaine introuvable.";
}
