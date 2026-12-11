"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { attachOrder } from "@/lib/accounts";
import { getDb } from "@/lib/db";
import { FeexpayError } from "@/lib/feexpay";
import { parseOrderInput } from "@/lib/order-input";
import {
  createReservation,
  getOrderStatus,
  recordPaymentResult,
  type OrderStatus,
  type ReservationError,
} from "@/lib/orders";
import { confirmPayment, getPaymentProvider, refreshOrderPayment, setPaymentReference } from "@/lib/payment";
import { currentAccount, openSession } from "@/lib/session";

// Chaque fonction exportée ici est un point d'entrée public.

export type PlaceOrderResult =
  | { ok: true; orderId: string }
  | { ok: false; error: ReservationError | "invalid" | "unavailable" | "payment" | "phone" | "test_number" };

export async function placeOrder(raw: unknown): Promise<PlaceOrderResult> {
  const db = getDb();
  const provider = getPaymentProvider();
  if (!db || !provider) return { ok: false, error: "unavailable" };
  const input = parseOrderInput(raw);
  if (!input) return { ok: false, error: "invalid" };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ipHash = createHash("sha256").update(`${input.weekId}:${ip}`).digest("hex");
  const now = new Date();

  const reservation = await createReservation(db, input, { now, ipHash, provider: provider.name });
  if (!reservation.ok) {
    refresh(); // places restantes à jour
    return reservation;
  }

  const { orderId, amount } = reservation;
  // Le compte ne doit jamais empêcher de payer.
  try {
    const account = await currentAccount();
    const token = await attachOrder(db, orderId, input, account?.id ?? null, now);
    if (token) await openSession(token);
  } catch (error) {
    console.error("Création du compte impossible", error);
  }
  try {
    const reference = await provider.requestPayment({
      orderId,
      amount,
      phone: input.payPhone ?? input.phone,
      operator: input.operator,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
    });
    await setPaymentReference(db, provider.name, orderId, reference);
  } catch (error) {
    console.error("Demande de paiement impossible", error);
    await recordPaymentResult(
      db,
      { provider: provider.name, reference: orderId, success: false, amount, payload: null },
      now,
    );
    const code = error instanceof FeexpayError ? error.code : "";
    if (code === "INVALID_PHONE_NUMBER") return { ok: false, error: "phone" };
    if (code === "INVALID_SANDBOX_TEST_NUMBER") return { ok: false, error: "test_number" };
    return { ok: false, error: "payment" };
  }
  return { ok: true, orderId };
}

export async function checkOrder(orderId: unknown): Promise<OrderStatus> {
  const db = getDb();
  if (!db || typeof orderId !== "string") return { status: "unknown" };
  const now = new Date();
  const provider = getPaymentProvider();
  if (provider) {
    try {
      await refreshOrderPayment(db, provider, orderId, now);
    } catch (error) {
      console.error("Statut du paiement illisible", error);
    }
  }
  const status = await getOrderStatus(db, orderId, now);
  // L'accueil, resté sous la fenêtre, doit montrer les indices que le paiement vient d'ouvrir.
  if (status.status === "paid") refresh();
  return status;
}

/** Remplace le webhook en développement. Sans effet avec un vrai prestataire. */
export async function simulatePayment(orderId: unknown, success: unknown): Promise<void> {
  const db = getDb();
  const provider = getPaymentProvider();
  if (!db || provider?.name !== "simulation" || typeof orderId !== "string") return;

  const { rows } = await db.query("select montant from orders where id::text = $1", [orderId]);
  if (!rows[0]) return;
  await confirmPayment(
    db,
    {
      provider: "simulation",
      reference: orderId,
      success: success === true,
      amount: rows[0].montant,
      payload: { simulation: true },
    },
    new Date(),
  );
}
