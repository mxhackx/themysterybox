import type { Pool } from "pg";
import {
  feexpayConfig,
  getTransaction,
  requestToPay,
  type FeexpayRequest,
  type Transaction,
} from "./feexpay";
import { getMailer } from "./mailer";
import { receiptPath } from "./receipt";
import { siteUrl } from "./site";
import { clue3Time, recordPaymentResult, type PaymentOutcome, type PaymentResult } from "./orders";

export type PaymentProvider = {
  name: string;
  /** Envoie la demande de validation sur le téléphone. Renvoie la référence de la transaction. */
  requestPayment(request: FeexpayRequest): Promise<string>;
  /** Absent en simulation : le résultat est alors choisi à la main. */
  getTransaction?(reference: string): Promise<Transaction>;
};

const simulation: PaymentProvider = {
  name: "simulation",
  async requestPayment({ orderId }) {
    return orderId;
  },
};

/** `null` : aucun paiement possible, donc aucune commande. */
export function getPaymentProvider(): PaymentProvider | null {
  if (process.env.PAYMENT_PROVIDER === "simulation") {
    return process.env.VERCEL_ENV === "production" ? null : simulation;
  }
  const config = process.env.PAYMENT_PROVIDER === "feexpay" ? feexpayConfig() : null;
  return (
    config && {
      name: "feexpay",
      requestPayment: (request) => requestToPay(config, request),
      getTransaction: (reference) => getTransaction(config, reference),
    }
  );
}

/**
 * Remplace la référence provisoire (l'identifiant de commande) par celle du prestataire.
 * Sans effet si la commande a déjà sa référence.
 */
export async function setPaymentReference(db: Pool, provider: string, orderId: string, reference: string) {
  await db.query(
    "update payments set reference = $3 where prestataire = $1 and reference = $2",
    [provider, orderId, reference],
  );
}

async function sendReceipt(db: Pool, provider: string, reference: string) {
  const { rows } = await db.query(
    `select o.id, c.email, c.prenom, w.date_livraison::text as day, to_char(s.heure, 'HH24"h"MI') as time,
       o.adresse, o.montant, o.quantite, o.code_livraison, nullif(w.indice_2, '') as clue
     from payments p join orders o on o.id = p.order_id join customers c on c.id = o.customer_id
       join slots s on s.id = o.slot_id join weeks w on w.id = o.week_id
     where p.prestataire = $1 and p.reference = $2`,
    [provider, reference],
  );
  const order = rows[0];
  if (!order) return;
  await getMailer()?.sendReceipt({
    email: order.email,
    firstName: order.prenom,
    deliveryDate: order.day,
    time: order.time,
    address: order.adresse,
    amount: order.montant,
    quantity: order.quantite,
    clue3At: clue3Time(order.time),
    code: order.code_livraison,
    clue: order.clue,
    url: `${siteUrl}${receiptPath(order.id)}`,
  });
}

/** Enregistre un résultat de paiement et envoie le reçu, une seule fois par commande. */
export async function confirmPayment(db: Pool, result: PaymentResult, now: Date): Promise<PaymentOutcome> {
  const outcome = await recordPaymentResult(db, result, now);
  if (outcome === "confirmed") {
    // Un reçu non parti ne remet pas en cause un paiement reçu.
    try {
      await sendReceipt(db, result.provider, result.reference);
    } catch (error) {
      console.error("Reçu non envoyé", error);
    }
  }
  return outcome;
}

/** Relit une transaction chez le prestataire et enregistre son résultat s'il est définitif. */
export async function settleTransaction(
  db: Pool,
  provider: PaymentProvider,
  reference: string,
  now: Date,
): Promise<PaymentOutcome | "pending"> {
  if (!provider.getTransaction) return "unknown";
  const transaction = await provider.getTransaction(reference);
  if (transaction.status === "pending") return "pending";

  // Si la réponse à la demande s'est perdue, on retrouve la commande par son identifiant.
  if (transaction.orderId) await setPaymentReference(db, provider.name, transaction.orderId, reference);

  return confirmPayment(
    db,
    {
      provider: provider.name,
      reference,
      success: transaction.status === "successful",
      amount: transaction.amount,
      payload: transaction.raw,
    },
    now,
  );
}

/** Pendant l'attente du client : le paiement avance même sans webhook. */
export async function refreshOrderPayment(db: Pool, provider: PaymentProvider, orderId: string, now: Date) {
  const { rows } = await db.query(
    `select reference from payments
     where order_id::text = $1 and prestataire = $2 and statut = 'en_attente' and reference <> $1`,
    [orderId, provider.name],
  );
  if (rows[0]) await settleTransaction(db, provider, rows[0].reference, now);
}
