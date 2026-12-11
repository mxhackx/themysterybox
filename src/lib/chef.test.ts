import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chefPhotoUrl, defaultChef, getChef, getChefPhoto, saveChef } from "./chef";
import { MAX_PHOTO_BYTES } from "./photo";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("chef (Postgres)", () => {
  const db = new Pool({ connectionString: url });
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]);

  beforeAll(async () => {
    await db.query(await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8"));
  });
  afterAll(() => db.end());
  beforeEach(() => db.query("truncate chef"));

  it("montre les valeurs de départ tant que rien n'est saisi", async () => {
    expect(await getChef(db)).toEqual(defaultChef);
    expect(chefPhotoUrl(defaultChef)).toBe("/chef.webp");
  });

  it("garde la photo quand seul le nom change, et change d'adresse quand elle change", async () => {
    expect(await saveChef(db, "Awa", null)).toBe("");
    expect(await getChef(db)).toEqual({ name: "Awa", photoVersion: null });

    await saveChef(db, "Awa", jpeg);
    const first = chefPhotoUrl(await getChef(db));
    await saveChef(db, " Awa K. ", null);
    expect(chefPhotoUrl(await getChef(db))).toBe(first);
    expect(await getChefPhoto(db)).toEqual(jpeg);

    await saveChef(db, "Awa K.", jpeg);
    expect(chefPhotoUrl(await getChef(db))).not.toBe(first);
  });

  it("refuse un nom vide, un fichier qui n'est pas un JPEG ou trop lourd", async () => {
    expect(await saveChef(db, "  ", null)).toContain("nom");
    expect(await saveChef(db, "Awa", Buffer.from("<svg onload=alert(1)>"))).toContain("image");
    expect(await saveChef(db, "Awa", Buffer.concat([jpeg, Buffer.alloc(MAX_PHOTO_BYTES)]))).toContain("image");
    expect(await getChef(db)).toEqual(defaultChef);
  });
});
