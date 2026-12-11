// Usage : node scripts/db.mjs migrate | seed | demo | deploy
//   seed   : semaine à venir fictive et trois plats passés.
//   demo   : les trois plats passés seulement. N'ouvre aucune commande.
//   deploy : lancé par Vercel en production. Met le schéma à jour, puis ajoute les données de
//            démonstration qui manquent (semaine à venir si la base est vide, plats passés s'il n'y en a aucun).
import { readFile } from "node:fs/promises";
import pg from "pg";

const command = process.argv[2];
if (!["migrate", "seed", "demo", "deploy"].includes(command)) {
  throw new Error("Commande attendue : migrate, seed, demo ou deploy.");
}
if (command === "deploy" && (process.env.VERCEL_ENV !== "production" || !process.env.DATABASE_URL)) {
  console.log("Base non touchée : hors production, ou DATABASE_URL absente.");
  process.exit(0);
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL manque (voir .env.example).");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

async function migrate() {
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Schéma à jour.");
}

/** La semaine à venir, fictive : à corriger dans /equipe avant de vendre. */
async function upcomingWeek() {
  const { rows } = await client.query(`
    with prochain as (
      select date_trunc('week',
               (now() at time zone 'Africa/Porto-Novo') - interval '12 hours 30 minutes'
             )::date + 7 as jour
    ), semaine as (
      insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix,
                         allergenes, indice_1, indice_2, indice_3)
      select jour, 'Plat à définir', (jour + time '12:30') at time zone 'Africa/Porto-Novo',
             150, 5000, '{poisson,arachide}',
             'Il a passé la nuit à mariner.',
             'Sa sauce a pris tout son temps.',
             'Garde une serviette près de toi.'
      from prochain
      on conflict (date_livraison) do nothing
      returning id
    )
    insert into slots (week_id, heure, capacite)
    select semaine.id, c.heure::time, c.capacite
    from semaine,
         (values ('18:00', 38), ('18:30', 38), ('19:00', 37), ('19:30', 37)) as c (heure, capacite)
    returning id`);
  console.log(rows.length ? "Semaine de démonstration créée." : "La semaine existe déjà.");
}

async function pastDishes() {
  // Les trois derniers lundis servis (la veille évite de compter un lundi en cours), pour « Déjà servis ».
  const past = await client.query(`
    with passe as (
      select date_trunc('week', (now() at time zone 'Africa/Porto-Novo') - interval '1 day')::date - 7 * (d.n - 1) as jour,
        d.plat, d.indice
      from (values (1, 'Amiwo au poulet', 'Sa couleur ne vient pas du hasard.'),
                   (2, 'Poisson braisé et attiéké', 'Le charbon a fait le plus gros du travail.'),
                   (3, 'Riz au gras et mouton', 'Il a mijoté sans se presser.')) as d (n, plat, indice)
    ), semaine as (
      insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix, indice_1)
      select jour, plat, (jour + time '12:30') at time zone 'Africa/Porto-Novo', 150, 5000, indice from passe
      on conflict (date_livraison) do nothing
      returning id
    )
    insert into slots (week_id, heure, capacite)
    select semaine.id, c.heure::time, c.capacite
    from semaine,
         (values ('18:00', 38), ('18:30', 38), ('19:00', 37), ('19:30', 37)) as c (heure, capacite)
    returning week_id`);
  if (past.rowCount) console.log(`Plats passés de démonstration : ${past.rowCount / 4}.`);

  // Leurs photos (Unsplash, provisoires). Une photo déjà enregistrée n'est pas remplacée.
  let photos = 0;
  for (const [index, dish] of ["Amiwo au poulet", "Poisson braisé et attiéké", "Riz au gras et mouton"].entries()) {
    const photo = await readFile(new URL(`../db/demo/plat-${index + 1}.jpg`, import.meta.url));
    const { rowCount } = await client.query(
      "update weeks set photo = $2, photo_version = photo_version + 1 where plat_secret = $1 and photo is null",
      [dish, photo],
    );
    photos += rowCount;
  }
  if (photos) console.log(`Photos de démonstration ajoutées : ${photos}.`);
}

if (command === "migrate") await migrate();
if (command === "seed") await upcomingWeek();
if (command === "seed" || command === "demo") await pastDishes();
if (command === "deploy") {
  await migrate();
  // On ne remplit que ce qui manque : rien n'écrase le travail de l'équipe.
  const { rows } = await client.query(`
    select exists (select 1 from weeks) as used,
      exists (select 1 from weeks where date_livraison < (now() at time zone 'Africa/Porto-Novo')::date) as past`);
  if (!rows[0].used) await upcomingWeek();
  if (!rows[0].past) await pastDishes();
  console.log("Base de production prête.");
}

await client.end();
