import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { OrderInput } from "./order-input";
import { getReceipt } from "./receipt";
import { createReservation, getOpenWeek, getOrderStatus, recordPaymentResult } from "./orders";

const url = process.env.TEST_DATABASE_URL;

// Base jetable uniquement : les tables sont vidées avant chaque test.
describe.skipIf(!url)("commandes (Postgres)", () => {
  const db = new Pool({ connectionString: url, max: 20 });
  // Jeudi 10 décembre 2026 ; clôture lundi 14 à 12h30 au Bénin (11h30 UTC).
  const now = new Date("2026-12-10T09:00:00Z");
  const cutoff = new Date("2026-12-14T11:30:00Z");
  const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

  beforeAll(async () => {
    await db.query(await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8"));
  });
  afterAll(() => db.end());

  beforeEach(async () => {
    await db.query("truncate team_sessions, accounts, sessions, login_codes, payments, orders, customers, slots, weeks restart identity cascade");
    await db.query(
      `insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix,
         allergenes, indice_1, indice_2)
       values ('2026-12-14', 'secret', $1, 5, 5000, '{poisson,arachide}', 'un', 'deux')`,
      [cutoff],
    );
    await db.query("insert into slots (week_id, heure, capacite) values (1, '18:00', 2), (1, '18:30', 10)");
  });

  const input = (n: number, patch: Partial<OrderInput> = {}): OrderInput => ({
    weekId: 1,
    slotId: 2,
    allergies: ["aucune"],
    otherAllergy: "",
    quantity: 1,
    operator: "MTN",
    firstName: "Ama",
    lastName: "Dossou",
    email: "ama@exemple.com",
    phone: `01970000${String(n).padStart(2, "0")}`,
    payPhone: null,
    address: "Fidjrossè",
    position: null,
    ...patch,
  });

  const reserve = (n: number, patch: Partial<OrderInput> = {}, at = now) =>
    createReservation(db, input(n, patch), { now: at, ipHash: `ip${n}`, provider: "test" });

  async function reserved(n: number, patch: Partial<OrderInput> = {}) {
    const result = await reserve(n, patch);
    if (!result.ok) throw new Error(result.error);
    return result.orderId;
  }

  const pay = (reference: string, success = true, at = now, amount = 5000) =>
    recordPaymentResult(db, { provider: "test", reference, success, amount, payload: {} }, at);

  it("bloque un allergène présent dans la box", async () => {
    expect(await reserve(1, { allergies: ["autre"], otherAllergy: "cacahuète" })).toEqual({
      ok: false,
      error: "allergy",
    });
  });

  it("refuse un créneau complet", async () => {
    await reserved(1, { slotId: 1 });
    await reserved(2, { slotId: 1 });
    expect(await reserve(3, { slotId: 1 })).toEqual({ ok: false, error: "slot_full" });
  });

  it("ne survend jamais, même avec des demandes simultanées", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => reserve(i)));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect((await getOpenWeek(db, now))?.remaining).toBe(0);
  });

  it("compte chaque box d'une commande et fait payer le total", async () => {
    const result = await reserve(1, { quantity: 3 });
    expect(result).toMatchObject({ ok: true, amount: 15000 });
    expect((await getOpenWeek(db, now))?.remaining).toBe(2);
    expect(await reserve(2, { quantity: 3 })).toEqual({ ok: false, error: "sold_out" });
    expect(await reserve(3, { slotId: 1, quantity: 2 })).toMatchObject({ ok: true });
    expect(await reserve(4, { slotId: 1 })).toEqual({ ok: false, error: "sold_out" });
  });

  it("ne délivre reçu et facture qu'une fois la commande payée, numérotés dans l'ordre", async () => {
    const first = await reserved(1, { quantity: 2 });
    expect(await getReceipt(db, first)).toBeNull();
    expect(await getReceipt(db, "pas-un-identifiant")).toBeNull();
    await pay(first, true, now, 10000);
    const second = await reserved(2);
    await pay(second);
    const [a, b] = [await getReceipt(db, first), await getReceipt(db, second)];
    expect(a).toMatchObject({ quantity: 2, amount: 10000, paidOn: "2026-12-10", name: "Ama Dossou", delivered: false });
    expect(a!.invoice).toMatch(/^F-2026-\d{5}$/);
    expect(Number(b!.invoice.slice(-5))).toBe(Number(a!.invoice.slice(-5)) + 1);
  });

  it("n'envoie pas une seconde demande de paiement sur un numéro déjà sollicité", async () => {
    await reserved(1, { payPhone: "0197999999" });
    expect(await reserve(2, { payPhone: "0197999999" })).toEqual({ ok: false, error: "pending" });
  });

  it("ferme à 12h30 pile", async () => {
    expect((await reserve(1, {}, new Date(cutoff.getTime() - 1))).ok).toBe(true);
    expect(await reserve(2, {}, cutoff)).toEqual({ ok: false, error: "closed" });
    expect(await getOpenWeek(db, cutoff)).toBeNull();
  });

  it("libère la place après un refus et accepte un nouvel essai", async () => {
    const first = await reserved(1, { slotId: 1 });
    expect(await reserve(1)).toEqual({ ok: false, error: "pending" });
    expect(await pay(first, false)).toBe("failed");
    expect(await getOrderStatus(db, first, now)).toEqual({ status: "failed" });

    const second = await reserved(1, { slotId: 1 });
    expect(await pay(second)).toBe("confirmed");
    expect(await getOrderStatus(db, second, now)).toMatchObject({ status: "paid", time: "18h00" });
  });

  it("ignore un webhook reçu deux fois", async () => {
    const id = await reserved(1);
    expect(await pay(id)).toBe("confirmed");
    const before = await getOrderStatus(db, id, now);
    expect(await pay(id)).toBe("duplicate");
    expect(await pay(id, false)).toBe("duplicate");
    expect(await getOrderStatus(db, id, now)).toEqual(before);
  });

  it("libère la place après 10 minutes", async () => {
    await reserved(1, { slotId: 1 });
    await reserved(2, { slotId: 1 });
    expect((await reserve(3, { slotId: 1 }, later(11))).ok).toBe(true);
  });

  it("marque à rembourser un paiement tardif sans place", async () => {
    const late = await reserved(1, { slotId: 1 });
    await reserve(2, { slotId: 1 }, later(11));
    await reserve(3, { slotId: 1 }, later(11));
    expect(await pay(late, true, later(12))).toBe("to_refund");
    expect(await getOrderStatus(db, late, later(12))).toEqual({ status: "refund" });
  });

  it("ne confirme pas un montant différent", async () => {
    expect(await pay(await reserved(1), true, now, 100)).toBe("to_refund");
  });

  it("réserve l'indice 2 aux commandes payées", async () => {
    expect((await getOpenWeek(db, new Date("2026-12-13T12:00:00Z")))?.clues).toEqual(["un", null, null]);
    const id = await reserved(1);
    expect(await getOrderStatus(db, id, now)).toEqual({ status: "pending" });
    await pay(id);
    expect(await getOrderStatus(db, id, now)).toMatchObject({ status: "paid", clue: "deux" });
  });
});
