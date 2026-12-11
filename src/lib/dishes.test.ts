import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDishPhoto, listPastDishes, saveDishPhoto } from "./dishes";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("plats servis (Postgres)", () => {
  const db = new Pool({ connectionString: url });
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]);
  // Dernier créneau 18h30 : fin à 19h au Bénin, soit 18h UTC.
  const before = new Date("2026-12-14T17:59:00Z");
  const after = new Date("2026-12-14T18:00:00Z");

  beforeAll(async () => {
    await db.query(await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8"));
  });
  afterAll(() => db.end());
  beforeEach(async () => {
    await db.query("truncate payments, orders, slots, weeks restart identity cascade");
    await db.query(
      `insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix, indice_1)
       values ('2026-12-14', 'Amiwo', '2026-12-14T11:30:00Z', 150, 5000, 'un')`,
    );
    await db.query("insert into slots (week_id, heure, capacite) values (1, '18:00', 75), (1, '18:30', 75)");
  });

  it("ne dévoile le plat et sa photo qu'une fois la livraison terminée", async () => {
    expect(await saveDishPhoto(db, 1, jpeg)).toBe("");
    expect(await listPastDishes(db, before)).toEqual([]);
    expect((await getDishPhoto(db, 1, before))?.public).toBe(false);
    expect(await listPastDishes(db, after)).toEqual([{ id: 1, day: "2026-12-14", dish: "Amiwo", clue: "un", photoVersion: 1 }]);
    expect(await getDishPhoto(db, 1, after)).toEqual({ photo: jpeg, public: true });
  });

  it("cache une semaine jamais remplie et refuse un faux fichier", async () => {
    expect(await saveDishPhoto(db, 1, Buffer.from("<svg onload=alert(1)>"))).toContain("image");
    expect(await saveDishPhoto(db, 9, jpeg)).toContain("introuvable");
    expect(await getDishPhoto(db, 1, after)).toBeNull();
    await db.query("update weeks set plat_secret = 'À définir'");
    expect(await listPastDishes(db, after)).toEqual([]);
  });
});
