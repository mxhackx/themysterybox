// La cheffe présentée sur l'accueil : nom et photo, modifiables dans l'espace équipe.
import type { Pool } from "pg";
import { box } from "@/config/box";

/** Sous la limite d'envoi d'une action serveur (1 Mo). */
export const MAX_CHEF_PHOTO_BYTES = 900_000;
const MAX_NAME = 60;

export type Chef = {
  name: string;
  /** `null` : aucune photo envoyée, le site montre celle livrée avec lui. */
  photoVersion: number | null;
};

export const defaultChef: Chef = { name: box.chef, photoVersion: null };

export const chefPhotoUrl = (chef: Chef) =>
  chef.photoVersion === null ? "/chef.webp" : `/cheffe/photo?v=${chef.photoVersion}`;

export async function getChef(db: Pool): Promise<Chef> {
  const { rows } = await db.query(
    "select nom, case when photo is not null then version end as version from chef",
  );
  return rows[0] ? { name: rows[0].nom, photoVersion: rows[0].version } : defaultChef;
}

/** `photo` à `null` : on garde l'actuelle. Renvoie un message d'erreur, ou `""`. */
export async function saveChef(db: Pool, rawName: string, photo: Buffer | null): Promise<string> {
  const name = rawName.trim();
  if (!name || name.length > MAX_NAME) return `Le nom fait de 1 à ${MAX_NAME} caractères.`;
  if (photo) {
    // Le navigateur envoie du JPEG : on vérifie la signature et le poids.
    const jpeg = photo.length > 3 && photo[0] === 0xff && photo[1] === 0xd8 && photo[2] === 0xff;
    if (!jpeg || photo.length > MAX_CHEF_PHOTO_BYTES) return "Cette image n’a pas pu être enregistrée.";
  }
  await db.query(
    `insert into chef as c (nom, photo) values ($1, $2)
     on conflict (id) do update set nom = excluded.nom,
       photo = coalesce(excluded.photo, c.photo),
       version = c.version + case when excluded.photo is null then 0 else 1 end`,
    [name, photo],
  );
  return "";
}

export async function getChefPhoto(db: Pool): Promise<Buffer | null> {
  const { rows } = await db.query("select photo from chef");
  return rows[0]?.photo ?? null;
}
