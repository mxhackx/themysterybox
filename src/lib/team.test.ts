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
  updateWeek,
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
    dish: "Plat",
    description: " Riz et poisson. ",
    clues: ["un", "deux", "trois"],
    allergens: [],
    price: 5000,
    slots: [{ id: 1, capacity: 38 }],
    ...patch,
  });

  async function paidOrder() {
    const input: OrderInput = {
      weekId: 1,
      slotId: 1,
      allergies: ["lait"],
      otherAllergy: "",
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
    expect(await getDashboard(db, 1, now)).toMatchObject({ confirmed: 1, week: { capacity: 150, dish: "Plat", description: "Riz et poisson." } });
  });

  it("change le prix des prochaines commandes seulement", async () => {
    await createWeek(db, now);
    await paidOrder();
    expect(await updateWeek(db, 1, week({ price: 50 }), now)).toContain("prix");
    expect(await updateWeek(db, 1, week({ price: 6000 }), now)).toBe("");
    expect((await getOpenWeek(db, now))?.price).toBe(6000);
    expect((await db.query("select montant from orders")).rows).toEqual([{ montant: 5000 }]);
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
