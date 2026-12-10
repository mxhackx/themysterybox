import { getDb } from "@/lib/db";
import { verifyWebhook } from "@/lib/feexpay";
import { getPaymentProvider, settleTransaction } from "@/lib/payment";

const MAX_BODY = 10_000;

/** Notification de FeexPay. Son contenu ne sert qu'à savoir quelle transaction relire. */
export async function POST(request: Request) {
  const body = await request.text();
  const now = new Date();
  if (
    body.length > MAX_BODY ||
    !verifyWebhook(request.headers, body, process.env.FEEXPAY_WEBHOOK_SECRET, now)
  ) {
    return new Response(null, { status: 401 });
  }

  let reference: unknown;
  try {
    reference = JSON.parse(body).reference;
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof reference !== "string" || !reference) return new Response(null, { status: 400 });

  const db = getDb();
  const provider = getPaymentProvider();
  // 503 : FeexPay renverra la notification.
  if (!db || provider?.name !== "feexpay") return new Response(null, { status: 503 });

  try {
    await settleTransaction(db, provider, reference, now);
  } catch (error) {
    console.error("Webhook FeexPay non traité", error);
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 200 });
}
