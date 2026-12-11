import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { attachOrder, getCheckoutDetails, getSessionAccount, getMyClues, listOrders, requestLoginCode, savePhoto, verifyLoginCode } from "./accounts";
import type { Details, OrderInput } from "./order-input";
import { createReservation, recordPaymentResult } from "./orders";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("comptes (Postgres)", () => {
  const db = new Pool({ connectionString: url });
  const now = new Date("2026-12-10T09:00:00Z");
  const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
  const buyer: Details = {
    email: "Ama@Exemple.com",
    firstName: "Ama",
    lastName: "Dossou",
    phone: "0197000001",
    operator: "MTN",
    payPhone: null,
    address: "Fidjrossè",
    position: null,
  };

  beforeAll(async () => {
    await db.query(await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8"));
  });
  afterAll(() => db.end());

  beforeEach(async () => {
    await db.query("truncate team_sessions, accounts, sessions, login_codes, payments, orders, customers, slots, weeks restart identity cascade");
    await db.query(
      `insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix, indice_2, indice_3)
       values ('2026-12-14', 'secret', '2026-12-14T11:30:00Z', 50, 5000, 'deux', 'trois')`,
    );
    await db.query("insert into slots (week_id, heure, capacite) values (1, '18:00', 50)");
  });

  async function order(n: number) {
    const input: OrderInput = {
      ...buyer,
      weekId: 1,
      slotId: 1,
      allergies: ["aucune"],
      otherAllergy: "",
      quantity: 1,
      phone: `019700000${n}`,
    };
    const result = await createReservation(db, input, { now, ipHash: `ip${n}`, provider: "test" });
    if (!result.ok) throw new Error(result.error);
    await recordPaymentResult(db, { provider: "test", reference: result.orderId, success: true, amount: 5000, payload: {} }, now);
    return result.orderId;
  }

  async function login(minutes = 0) {
    const request = await requestLoginCode(db, buyer.email, "ip", later(minutes));
    if (request.status !== "ok" || !request.code) throw new Error("pas de code");
    return request.code;
  }

  const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

  it("crée le compte à la première commande et ouvre une session", async () => {
    const token = await attachOrder(db, await order(1), buyer, null, now);
    const account = await getSessionAccount(db, token!, now);
    expect(account).toMatchObject({ email: "ama@exemple.com", firstName: "Ama", hasPhoto: false });
    expect(await listOrders(db, account!.id, now)).toMatchObject([{ status: "paid", clues: [null, "deux", null] }]);
  });

  it("montre l'indice 3 trente minutes avant le créneau du client", async () => {
    const token = await attachOrder(db, await order(1), buyer, null, now);
    const { id } = (await getSessionAccount(db, token!, now))!;
    // 17h30 à Cotonou = 16h30 UTC.
    expect(await listOrders(db, id, new Date("2026-12-14T16:29:00Z"))).toMatchObject([{ clues: [null, "deux", null] }]);
    expect(await listOrders(db, id, new Date("2026-12-14T16:30:00Z"))).toMatchObject([
      { clues: [null, "deux", "trois"], clue3At: "lundi à 17h30" },
    ]);
  });

  it("montre au client ses indices jusqu'au soir de sa livraison, même commandes fermées", async () => {
    const token = await attachOrder(db, await order(1), buyer, null, now);
    const { id } = (await getSessionAccount(db, token!, now))!;
    expect(await getMyClues(db, id, now)).toEqual({ day: "2026-12-14", clues: [null, "deux", null], clue3Time: "17h30" });
    expect((await getMyClues(db, id, new Date("2026-12-14T16:30:00Z")))?.clues[2]).toBe("trois");
    // Minuit au Bénin : 23h UTC.
    expect(await getMyClues(db, id, new Date("2026-12-14T23:00:00Z"))).toBeNull();
    await db.query("update orders set statut = 'annule'");
    expect(await getMyClues(db, id, now)).toBeNull();
  });

  it("ne montre le plat et sa photo qu'après la livraison", async () => {
    const token = await attachOrder(db, await order(1), buyer, null, now);
    const { id } = (await getSessionAccount(db, token!, now))!;
    await db.query("update weeks set photo = '\\xffd8ff'::bytea, photo_version = 1");
    expect(await listOrders(db, id, now)).toMatchObject([{ dish: null, photo: null }]);
    // Dernier créneau 18h : fin à 18h30 au Bénin, soit 17h30 UTC.
    expect(await listOrders(db, id, new Date("2026-12-14T17:30:00Z"))).toMatchObject([
      { dish: "secret", photo: { weekId: 1, version: 1 } },
    ]);
  });

  it("n'ouvre rien à qui saisit l'e-mail d'un autre", async () => {
    const first = await attachOrder(db, await order(1), buyer, null, now);
    expect(await attachOrder(db, await order(2), buyer, null, now)).toBeNull();
    const account = await getSessionAccount(db, first!, now);
    expect(await listOrders(db, account!.id, now)).toHaveLength(1);
  });

  it("reprend les infos du titulaire, jamais celles d'un inconnu", async () => {
    const token = await attachOrder(db, await order(1), buyer, null, now);
    const { id } = (await getSessionAccount(db, token!, now))!;
    await verifyLoginCode(db, buyer.email, await login(), now);

    await attachOrder(db, await order(2), { ...buyer, address: "Ailleurs", payPhone: "0166000000" }, null, now);
    expect(await getCheckoutDetails(db, id)).toMatchObject({ address: "Fidjrossè", payPhone: null });

    await attachOrder(db, await order(3), { ...buyer, operator: "Moov", payPhone: "0195000000" }, id, now);
    expect(await getCheckoutDetails(db, id)).toMatchObject({ operator: "Moov", payPhone: "0195000000" });
  });

  it("le code ferme les anciennes sessions et rapatrie les commandes", async () => {
    const intruder = await attachOrder(db, await order(1), buyer, null, now);
    await attachOrder(db, await order(2), buyer, null, now);
    const token = await verifyLoginCode(db, buyer.email, await login(), now);
    expect(await getSessionAccount(db, intruder!, now)).toBeNull();
    const account = await getSessionAccount(db, token!, now);
    expect(await listOrders(db, account!.id, now)).toHaveLength(2);
  });

  it("refuse un code réutilisé, expiré ou essayé trop de fois", async () => {
    await attachOrder(db, await order(1), buyer, null, now);
    const used = await login();
    expect(await verifyLoginCode(db, buyer.email, used, now)).not.toBeNull();
    expect(await verifyLoginCode(db, buyer.email, used, now)).toBeNull();

    const old = await login(2);
    expect(await verifyLoginCode(db, buyer.email, old, later(13))).toBeNull();

    const guessed = await login(15);
    for (let i = 0; i < 5; i++) await verifyLoginCode(db, buyer.email, wrong(guessed), later(15));
    expect(await verifyLoginCode(db, buyer.email, guessed, later(15))).toBeNull();
  });

  it("limite les demandes de code, compte existant ou non", async () => {
    expect(await requestLoginCode(db, "personne@exemple.com", "ip", now)).toEqual({ status: "ok", code: null });
    expect(await requestLoginCode(db, "personne@exemple.com", "ip", later(0.5))).toEqual({ status: "wait" });
    for (let i = 2; i <= 5; i++) {
      expect((await requestLoginCode(db, "personne@exemple.com", "ip", later(i * 2))).status).toBe("ok");
    }
    expect(await requestLoginCode(db, "personne@exemple.com", "ip", later(20))).toEqual({ status: "wait" });
  });

  it("n'accepte qu'une petite image JPEG", async () => {
    await attachOrder(db, await order(1), buyer, null, now);
    expect(await savePhoto(db, 1, Buffer.from("<svg onload=alert(1)>"))).toBe(false);
    expect(await savePhoto(db, 1, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200_000)]))).toBe(false);
    expect(await savePhoto(db, 1, Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
  });
});
