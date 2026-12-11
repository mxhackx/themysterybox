import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { feexpayConfig, FeexpayError, requestToPay, verifyWebhook } from "./feexpay";
import type { OrderInput } from "./order-input";
import { createReservation, getOrderStatus } from "./orders";
import { refreshOrderPayment, setPaymentReference, settleTransaction, type PaymentProvider } from "./payment";

const config = { key: "test_key_x", shop: "boutique", live: false };
const env = (values: Record<string, string>) =>
  ({ FEEXPAY_API_KEY: "test_key_x", FEEXPAY_SHOP_ID: "s", ...values }) as unknown as NodeJS.ProcessEnv;

describe("configuration FeexPay", () => {
  it("refuse une clé qui ne correspond pas au mode", () => {
    expect(feexpayConfig(env({}))).toMatchObject({ live: false });
    expect(feexpayConfig(env({ FEEXPAY_ENV: "live" }))).toBeNull();
    expect(feexpayConfig(env({ FEEXPAY_API_KEY: "fp_x" }))).toBeNull();
  });

  it("interdit le bac à sable en production", () => {
    expect(feexpayConfig(env({ VERCEL_ENV: "production" }))).toBeNull();
  });
});

describe("demande de paiement", () => {
  afterEach(() => vi.unstubAllGlobals());
  const request = {
    amount: 5000,
    phone: "0197000000",
    operator: "Celtiis",
    orderId: "commande",
    firstName: "Ama",
    lastName: "Dossou",
    email: "ama@exemple.com",
  } as const;

  it("envoie le réseau, l'indicatif 229 et l'identifiant de commande", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ reference: "ref-1", status: "PENDING" }));
    vi.stubGlobal("fetch", fetch);
    expect(await requestToPay(config, request)).toBe("ref-1");

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://sandbox-api.feexpay.me/api/transactions/public/requesttopay/celtiis_bj");
    expect(JSON.parse(init.body)).toMatchObject({ phoneNumber: "2290197000000", callback_info: "commande" });
  });

  it("ne garde que le code d'une erreur", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ code: "INVALID_PHONE_NUMBER", api_key: "secret" }, { status: 400 })),
    );
    const error = await requestToPay(config, request).catch((e) => e);
    expect(error).toBeInstanceOf(FeexpayError);
    expect(error.code).toBe("INVALID_PHONE_NUMBER");
    expect(error.message).not.toContain("secret");
  });
});

describe("webhook", () => {
  // Valeurs d'essai publiées dans la documentation FeexPay.
  const secret = "fxp_whsec_test_9vQ2kXr7LmN4pT8wZ1yB6cD3fH5jK0sA";
  const body = '{"reference":"1e636dff-6b81-499e-bf8b-64b4a07a02a8","status":"SUCCESSFUL","amount":250}';
  const headers = new Headers({
    "x-feexpay-timestamp": "1762790400",
    "x-feexpay-delivery-id": "9b2f6c1e-4d7a-4b8e-a1c3-5e6f7a8b9c0d",
    "x-feexpay-signature": "v1=eea4da5dab69a92b2daf07af713c0a474b7bcc1fdaf5b4bea38ff22b63300664",
  });
  const sentAt = new Date(1762790400_000);

  it("vérifie la signature HMAC", () => {
    expect(verifyWebhook(headers, body, secret, sentAt)).toBe(true);
    expect(verifyWebhook(headers, body.replace("250", "1"), secret, sentAt)).toBe(false);
    expect(verifyWebhook(headers, body, secret, new Date(sentAt.getTime() + 600_000))).toBe(false);
  });

  it("vérifie l'en-tête Authorization, et refuse tout sans secret", () => {
    const bearer = new Headers({ authorization: "Bearer mot" });
    expect(verifyWebhook(bearer, body, "mot", sentAt)).toBe(true);
    expect(verifyWebhook(bearer, body, "autre", sentAt)).toBe(false);
    expect(verifyWebhook(bearer, body, undefined, sentAt)).toBe(false);
  });
});

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("confirmation du paiement (Postgres)", () => {
  const db = new Pool({ connectionString: url });
  const now = new Date("2026-12-10T09:00:00Z");

  beforeAll(async () => {
    await db.query(await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8"));
  });
  afterAll(() => db.end());

  async function reserve() {
    await db.query("truncate team_sessions, accounts, sessions, login_codes, payments, orders, customers, slots, weeks restart identity cascade");
    await db.query(
      `insert into weeks (date_livraison, plat_secret, cloture_a, capacite_totale, prix)
       values ('2026-12-14', 'secret', '2026-12-14T11:30:00Z', 10, 5000)`,
    );
    await db.query("insert into slots (week_id, heure, capacite) values (1, '18:00', 10)");
    const input: OrderInput = {
      weekId: 1,
      slotId: 1,
      allergies: ["aucune"],
      otherAllergy: "", quantity: 1,
      operator: "MTN",
      firstName: "Ama",
      lastName: "Dossou",
      email: "ama@exemple.com",
      phone: "0197000000",
      payPhone: null,
      address: "Fidjrossè",
      position: null,
    };
    const result = await createReservation(db, input, { now, ipHash: "ip", provider: "feexpay" });
    if (!result.ok) throw new Error(result.error);
    return result.orderId;
  }

  const provider = (status: "successful" | "pending", orderId: string, amount = 5000): PaymentProvider => ({
    name: "feexpay",
    requestPayment: async () => "ref-1",
    getTransaction: async () => ({ status, amount, orderId, raw: {} }),
  });

  it("confirme la commande en relisant la transaction", async () => {
    const id = await reserve();
    await setPaymentReference(db, "feexpay", id, "ref-1");
    await refreshOrderPayment(db, provider("pending", id), id, now);
    expect(await getOrderStatus(db, id, now)).toMatchObject({ status: "pending" });
    await refreshOrderPayment(db, provider("successful", id), id, now);
    expect(await getOrderStatus(db, id, now)).toMatchObject({ status: "paid" });
  });

  it("retrouve la commande si la référence n'avait pas été enregistrée", async () => {
    const id = await reserve();
    expect(await settleTransaction(db, provider("successful", id), "ref-perdue", now)).toBe("confirmed");
  });

  it("ne livre pas un paiement d'un autre montant", async () => {
    const id = await reserve();
    expect(await settleTransaction(db, provider("successful", id, 100), "ref-1", now)).toBe("to_refund");
  });
});
