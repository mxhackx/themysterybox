// Le chef présenté sur l'accueil : nom, présentation et photo, modifiables dans l'espace équipe.
import type { Pool } from "pg";
import { box } from "@/config/box";
import { isAcceptablePhoto } from "./photo";

const MAX_NAME = 60;
export const MAX_PRESENTATION = 500;

export type Chef = {
  name: string;
  /** Vide : l'accueil garde son texte, qui suit les horaires et le stock. */
  presentation: string;
  /** `null` : aucune photo envoyée, le site montre celle livrée avec lui. */
  photoVersion: number | null;
};

export const defaultChef: Chef = { name: box.chef, presentation: "", photoVersion: null };

export const chefPhotoUrl = (chef: Chef) =>
  chef.photoVersion === null ? "/chef.webp" : `/chef/photo?v=${chef.photoVersion}`;

export async function getChef(db: Pool): Promise<Chef> {
  const { rows } = await db.query(
    "select nom, presentation, case when photo is not null then version end as version from chef",
  );
  const chef = rows[0];
  return chef ? { name: chef.nom, presentation: chef.presentation, photoVersion: chef.version } : defaultChef;
}

/** `photo` à `null` : on garde l'actuelle. Renvoie un message d'erreur, ou `""`. */
export async function saveChef(
  db: Pool,
  input: { name: string; presentation: string },
  photo: Buffer | null,
): Promise<string> {
  const name = input.name.trim();
  const presentation = input.presentation.trim();
  if (!name || name.length > MAX_NAME) return `Le nom fait de 1 à ${MAX_NAME} caractères.`;
  if (presentation.length > MAX_PRESENTATION) return `La présentation dépasse ${MAX_PRESENTATION} caractères.`;
  if (photo && !isAcceptablePhoto(photo)) return "Cette image n’a pas pu être enregistrée.";
  await db.query(
    `insert into chef as c (nom, photo, presentation) values ($1, $2, $3)
     on conflict (id) do update set nom = excluded.nom, presentation = excluded.presentation,
       photo = coalesce(excluded.photo, c.photo),
       version = c.version + case when excluded.photo is null then 0 else 1 end`,
    [name, photo, presentation],
  );
  return "";
}

export async function getChefPhoto(db: Pool): Promise<Buffer | null> {
  const { rows } = await db.query("select photo from chef");
  return rows[0]?.photo ?? null;
}
