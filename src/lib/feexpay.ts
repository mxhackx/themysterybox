// FeexPay (https://docs.feexpay.me) : le client valide la demande sur son téléphone.
// Côté serveur uniquement : la clé privée ne doit jamais atteindre le navigateur.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Operator } from "./order-input";

const NETWORKS: Record<Operator, string> = { MTN: "mtn", Moov: "moov", Celtiis: "celtiis_bj" };
const SIGNATURE_TOLERANCE_SECONDS = 300;

export type FeexpayConfig = { key: string; shop: string; live: boolean };

/** `null` si la configuration est incomplète ou incohérente. */
export function feexpayConfig(env: NodeJS.ProcessEnv = process.env): FeexpayConfig | null {
  const { FEEXPAY_API_KEY: key, FEEXPAY_SHOP_ID: shop } = env;
  const live = env.FEEXPAY_ENV === "live";
  if (!key || !shop) return null;
  // Une clé de test ne marche qu'en bac à sable, une clé réelle qu'en production.
  if (live ? key.startsWith("test_") : key.startsWith("fp_")) return null;
  // En ligne, le bac à sable livrerait des box jamais payées.
  if (env.VERCEL_ENV === "production" && !live) return null;
  return { key, shop, live };
}

export class FeexpayError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`FeexPay a répondu ${status}${code ? ` ${code}` : ""}`);
  }
}

async function call(config: FeexpayConfig, path: string, body?: object): Promise<Record<string, unknown>> {
  const base = config.live ? "https://api-v2.feexpay.me" : "https://sandbox-api.feexpay.me";
  const response = await fetch(`${base}/api/transactions/public/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${config.key}`,
      Accept: "application/json",
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    // Seul le code est gardé : le corps d'une erreur peut contenir la clé.
    throw new FeexpayError(response.status, typeof data.code === "string" ? data.code : "");
  }
  return data;
}

export type FeexpayRequest = {
  amount: number;
  /** 10 chiffres commençant par 01. */
  phone: string;
  operator: Operator;
  orderId: string;
  firstName: string;
  lastName: string;
  email: string;
};

/** Lance la demande de paiement et renvoie la référence FeexPay. */
export async function requestToPay(config: FeexpayConfig, request: FeexpayRequest): Promise<string> {
  const data = await call(config, `requesttopay/${NETWORKS[request.operator]}`, {
    shop: config.shop,
    amount: request.amount,
    phoneNumber: `229${request.phone}`,
    description: "Box du lundi",
    callback_info: request.orderId,
    first_name: request.firstName,
    last_name: request.lastName,
    email: request.email,
  });
  if (typeof data.reference !== "string" || !data.reference) throw new FeexpayError(502, "NO_REFERENCE");
  return data.reference;
}

export type Transaction = {
  status: "pending" | "successful" | "failed";
  amount: number;
  /** Notre identifiant de commande, tel que FeexPay l'a enregistré. */
  orderId: string | null;
  raw: unknown;
};

/** Le statut qui fait foi : lu chez FeexPay, jamais dans le navigateur ni dans un webhook. */
export async function getTransaction(config: FeexpayConfig, reference: string): Promise<Transaction> {
  const data = await call(config, `single/status/${encodeURIComponent(reference)}`);
  const status = String(data.status).toUpperCase();
  return {
    // Toute valeur inconnue (dont « IN PENDING STATE ») vaut « en attente ».
    status: status === "SUCCESSFUL" ? "successful" : status === "FAILED" ? "failed" : "pending",
    amount: Number(data.amount),
    orderId: typeof data.callback_info === "string" ? data.callback_info : null,
    raw: data,
  };
}

const sameText = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Accepte les deux protections proposées par FeexPay : la signature HMAC (secret `fxp_whsec_…`)
 * ou l'en-tête `Authorization: Bearer <secret>` choisi dans le tableau de bord.
 */
export function verifyWebhook(headers: Headers, body: string, secret: string | undefined, now: Date): boolean {
  if (!secret) return false;
  if (!secret.startsWith("fxp_whsec_")) return sameText(headers.get("authorization") ?? "", `Bearer ${secret}`);

  const timestamp = headers.get("x-feexpay-timestamp");
  const delivery = headers.get("x-feexpay-delivery-id");
  const signatures = headers.get("x-feexpay-signature");
  if (!timestamp || !delivery || !signatures) return false;
  if (!(Math.abs(now.getTime() / 1000 - Number(timestamp)) <= SIGNATURE_TOLERANCE_SECONDS)) return false;

  const expected = `v1=${createHmac("sha256", secret).update(`${timestamp}.${delivery}.${body}`).digest("hex")}`;
  return signatures.split(",").some((signature) => sameText(signature.trim(), expected));
}
