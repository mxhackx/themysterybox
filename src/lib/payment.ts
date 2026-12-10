export type PaymentRequest = {
  reference: string;
  amount: number;
  phone: string;
  operator: string;
};

export type PaymentProvider = {
  name: string;
  /** Envoie la demande de validation sur le téléphone du client. */
  requestPayment(request: PaymentRequest): Promise<void>;
};

const simulation: PaymentProvider = {
  name: "simulation",
  async requestPayment() {},
};

/**
 * `null` : aucun paiement possible, donc aucune commande.
 * FeexPay ou KkiaPay se branchera ici une fois le choix confirmé.
 */
export function getPaymentProvider(): PaymentProvider | null {
  const simulated =
    process.env.PAYMENT_PROVIDER === "simulation" && process.env.VERCEL_ENV !== "production";
  return simulated ? simulation : null;
}
