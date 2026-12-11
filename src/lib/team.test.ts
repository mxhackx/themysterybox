import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { OrderInput } from "./order-input";
import { createReservation, getOpenWeek, recordPaymentResult } from "./orders";
import {
  createTeamSession,
  createWeek,
  getDashboard,
  getTeamEmail,
  isTeamEmail,
  listClients,
  updateWeek,
  moveOrder,
  validateDelivery,
  type WeekInput,
} from "./team";

const url = process.env.TEST_DATABASE_URL;

it("n'accepte que les e-mails listés", () => {
  expect(isTeamEmail(" Chef@Exemple.com ", "chef@exemple.com, livreur@exemple.com")).toBe(true);
  expect(isTeamEmail("autre@exemple.com", "chef@exemple.com")).toBe(false);
  expect(isTeamEmail("", "")).toBe(false);
});

describe.skipIf(!url)("équipe (Postgres)", () => {
  const db = new Pool({ connectionString: url });
  const now = new Date("2026-12-10T09:00:00Z");

  beforeAll(async () => {
    await db.query(await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8"));
  });
  afterAll(() => db.end());
  beforeEach(async () => {
    await db.query("truncate team_sessions, accounts, sessions, login_codes, payments, orders, customers, slots, weeks restart identity cascade");
  });

  const week = (patch: Partial<WeekInput> = {}): WeekInput => ({
    day: "2026-12-14",
    closesAt: "2026-12-14T12:30",
    start: "18:00",
    end: "20:00",
    dish: "Plat",
    description: " Riz et poisson. ",
    ingredients: " Riz, poisson ",
    clues: ["un", "deux", "trois"],
    allergens: [],
    allergensAi: false,
    price: 5000,
    stock: 150,
    slots: [{ id: 1, capacity: 38 }],
    ...patch,
  });

  async function paidOrder() {
    const input: OrderInput = {
      weekId: 1,
      slotId: 1,
      allergies: ["lait"],
      otherAllergy: "",
      quantity: 1,
      operator: "MTN",
      firstName: "Ama",
      lastName: "Dossou",
      email: "ama@exemple.com",
      phone: "0197000001",
      payPhone: null,
      address: "Fidjrossè",
      position: null,
    };
    const result = await createReservation(db, input, { now, ipHash: "ip", provider: "test" });
    if (!result.ok) throw new Error(result.error);
    await recordPaymentResult(db, { provider: "test", reference: result.orderId, success: true, amount: 5000, payload: {} }, now);
    return result.orderId;
  }

  it("regroupe les commandes payées par client, sans les paiements en cours", async () => {
    await createWeek(db, now);
    await db.query(`
      insert into customers (prenom, nom, email, telephone) values
        ('Ama', 'Dossou', 'Ama@exemple.com', '0197000001'), ('Ama', 'Dossou', 'ama@exemple.com', '0197000002'),
        ('Yann', 'Kiki', 'yann@exemple.com', '0197000003')`);
    await db.query(`
      insert into orders (week_id, slot_id, customer_id, statut, allergies, adresse, numero_paiement, operateur, quantite, montant, ip_hash, expire_a, paye_le)
      select 1, (select min(id) from slots), v.customer, v.statut, '{aucune}', v.adresse, '0197000001', 'MTN', v.q, v.q * 5000, 'x', now(), v.paid
      from (values (1, 'paye', 'Ancienne', 1, timestamptz '2026-12-01'), (2, 'livre', 'Nouvelle', 2, timestamptz '2026-12-08'),
                   (3, 'en_attente', 'Cotonou', 1, null)) as v (customer, statut, adresse, q, paid)`);
    expect(await listClients(db)).toEqual([
      { email: "ama@exemple.com", name: "Ama Dossou", phone: "0197000002", address: "Nouvelle", orders: 2, boxes: 3, spent: 15000, lastDelivery: "2026-12-14" },
    ]);
  });

  it("prépare le prochain lundi puis le suivant", async () => {
    await createWeek(db, now);
    await createWeek(db, now);
    expect((await getDashboard(db, null, now))?.week.deliveryDate).toBe("2026-12-14");
    expect((await getDashboard(db, 2, now))?.week.deliveryDate).toBe("2026-12-21");
    expect(await getOpenWeek(db, now)).toMatchObject({ deliveryDate: "2026-12-14", remaining: 150 });
  });

  it("garde la livraison du jour à l'écran le lundi soir", async () => {
    await createWeek(db, now);
    await createWeek(db, now);
    expect((await getDashboard(db, null, new Date("2026-12-14T19:00:00Z")))?.week.id).toBe(1);
    expect((await getDashboard(db, null, new Date("2026-12-15T08:00:00Z")))?.week.id).toBe(2);
  });

  it("garde 150 box et ne retire aucune place déjà prise", async () => {
    await createWeek(db, now);
    await paidOrder();
    expect(await updateWeek(db, 1, week({ slots: [{ id: 1, capacity: 0 }] }), now)).toContain("créneau");
    expect(await updateWeek(db, 1, week({ slots: [{ id: 1, capacity: 37 }] }), now)).toContain("150");
    expect(await updateWeek(db, 1, week({ slots: [{ id: 1, capacity: 40 }] }), now)).toBe("");
    expect(await getDashboard(db, 1, now)).toMatchObject({ confirmed: 1, week: { capacity: 150, dish: "Plat", description: "Riz et poisson.", ingredients: "Riz, poisson" } });
  });

  it("change le prix des prochaines commandes seulement", async () => {
    await createWeek(db, now);
    await paidOrder();
    expect(await updateWeek(db, 1, week({ price: 50 }), now)).toContain("prix");
    expect(await updateWeek(db, 1, week({ price: 6000 }), now)).toBe("");
    expect((await getOpenWeek(db, now))?.price).toBe(6000);
    expect((await db.query("select montant from orders")).rows).toEqual([{ montant: 5000 }]);
  });

  it("change le jour, les heures et la fermeture tant que rien n'est réservé", async () => {
    await createWeek(db, now);
    const friday = week({ day: "2026-12-18", closesAt: "2026-12-17T20:00", start: "12:00", end: "13:30" });
    expect(await updateWeek(db, 1, { ...friday, closesAt: "2026-12-18T12:30" }, now)).toContain("avant la livraison");
    expect(await updateWeek(db, 1, { ...friday, start: "12:10" }, now)).toContain("demi-heures");
    expect(await updateWeek(db, 1, friday, now)).toBe("");
    expect((await getDashboard(db, 1, now))?.week).toMatchObject({
      deliveryDate: "2026-12-18", closesAt: "2026-12-17T20:00", start: "12:00", end: "13:30", locked: false,
    });
    expect((await getOpenWeek(db, now))?.slots.map((s) => [s.time, s.remaining])).toEqual([["12h00", 50], ["12h30", 50], ["13h00", 50]]);

    // La suivante reprend le même rythme.
    const next = await createWeek(db, now);
    expect((await getDashboard(db, next, now))?.week).toMatchObject({ deliveryDate: "2026-12-25", start: "12:00", end: "13:30" });
    expect(await updateWeek(db, next, friday, now)).toContain("déjà prévue");
  });

  it("ne déplace pas une livraison déjà réservée, mais laisse changer la fermeture", async () => {
    await createWeek(db, now);
    await paidOrder();
    expect(await updateWeek(db, 1, week({ end: "21:00" }), now)).toContain("réservées");
    expect(await updateWeek(db, 1, week({ day: "2026-12-15" }), now)).toContain("réservées");
    expect(await updateWeek(db, 1, week({ closesAt: "2026-12-13T18:00", slots: [{ id: 1, capacity: 38 }] }), now)).toBe("");
  });

  it("règle le stock, répartit les places et le reprend la semaine suivante", async () => {
    await createWeek(db, now);
    const places = async () => (await getDashboard(db, 1, now))!.slots.map((s) => s.capacity);
    const untouched = (await getDashboard(db, 1, now))!.slots.map((s) => ({ id: s.id, capacity: s.capacity }));
    expect(await updateWeek(db, 1, week({ stock: 0 }), now)).toContain("stock");
    expect(await updateWeek(db, 1, week({ stock: 41, price: 6000, slots: untouched }), now)).toBe("");
    expect(await places()).toEqual([11, 10, 10, 10]);
    const next = await createWeek(db, now);
    expect((await getDashboard(db, next, now))?.week).toMatchObject({ capacity: 41, price: 6000 });
  });

  it("ne descend pas le stock sous les box réservées", async () => {
    await createWeek(db, now);
    await paidOrder();
    await db.query("update orders set quantite = 3");
    expect(await updateWeek(db, 1, week({ stock: 2 }), now)).toContain("3 box");
  });

  it("fait avancer et reculer une commande payée, sans la livrer sans code", async () => {
    await createWeek(db, now);
    const id = await paidOrder();
    const stage = async () => (await getDashboard(db, 1, now))!.orders[0].stage;
    expect(await stage()).toBe(0);
    expect(await moveOrder(db, id, 2)).toBe(true);
    expect(await moveOrder(db, id, 1)).toBe(true);
    expect(await stage()).toBe(1);
    expect(await moveOrder(db, id, 3)).toBe(false);
    expect(await moveOrder(db, "autre", 1)).toBe(false);
  });

  it("signale une commande devenue dangereuse", async () => {
    await createWeek(db, now);
    await paidOrder();
    await updateWeek(db, 1, week({ allergens: ["lait"] }), now);
    expect((await getDashboard(db, 1, now))?.orders[0]).toMatchObject({ danger: true, allergies: ["Lait"] });
  });

  it("ne valide une livraison qu'avec le bon code, une fois", async () => {
    await createWeek(db, now);
    const id = await paidOrder();
    const { rows } = await db.query("select code_livraison as code from orders");
    const wrong = rows[0].code === "0000" ? "1111" : "0000";
    expect(await validateDelivery(db, id, wrong)).toBe(false);
    expect(await validateDelivery(db, id, rows[0].code)).toBe(true);
    expect(await validateDelivery(db, id, rows[0].code)).toBe(false);
    expect((await getDashboard(db, 1, now))?.delivered).toBe(1);
  });

  it("ferme l'accès dès que l'e-mail quitte la liste", async () => {
    process.env.ADMIN_EMAILS = "chef@exemple.com";
    const token = await createTeamSession(db, "chef@exemple.com", now);
    expect(await getTeamEmail(db, token, now)).toBe("chef@exemple.com");
    expect(await getTeamEmail(db, token, new Date(now.getTime() + 13 * 3_600_000))).toBeNull();
    process.env.ADMIN_EMAILS = "";
    expect(await getTeamEmail(db, token, now)).toBeNull();
  });
});
