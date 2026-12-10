// Usage : node scripts/db.mjs migrate | seed
import { readFile } from "node:fs/promises";
import pg from "pg";

const command = process.argv[2];
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL manque (voir .env.example).");
if (!["migrate", "seed"].includes(command)) throw new Error("Commande attendue : migrate ou seed.");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

if (command === "migrate") {
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Schéma à jour.");
} else {
  // Données de démonstration pour le prochain lundi. Ne pas lancer en production.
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

await client.end();
