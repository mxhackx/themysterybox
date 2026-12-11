import { box } from "@/config/box";
import { CODE_MINUTES } from "./accounts";
import { formatDay, formatPrice } from "./format";

export type Receipt = {
  email: string;
  firstName: string;
  /** AAAA-MM-JJ */
  deliveryDate: string;
  time: string;
  address: string;
  amount: number;
  quantity: number;
  /** Heure à laquelle l'indice 3 arrive. */
  clue3At: string;
  code: string;
  clue: string | null;
  /** Adresse complète du reçu en ligne. */
  url: string;
};

export type Mailer = {
  /** Vrai seulement en local, sans envoi réel : jamais sur un déploiement Vercel. */
  showCode: boolean;
  sendLoginCode(email: string, code: string): Promise<void>;
  sendReceipt(receipt: Receipt): Promise<void>;
};

type Message = { to: string; subject: string; text: string; html: string };

const escape = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/* Les messageries ignorent les feuilles de style : tout est écrit en ligne. */
function layout(title: string, body: string): string {
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:32px 12px;background:#4e2a1d;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#f4e6d2;border-radius:24px;color:#3b1f15"><tr><td style="padding:32px">
<p style="margin:0 0 20px;font-size:14px;font-weight:bold;color:#9c5436">${escape(box.name)}</p>
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">${escape(title)}</h1>
${body}
</td></tr></table></td></tr></table></body></html>`;
}

const paragraph = (text: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${escape(text)}</p>`;
const bigCode = (code: string) =>
  `<p style="margin:18px 0;font-size:40px;font-weight:bold;letter-spacing:10px">${escape(code)}</p>`;

export function loginCodeMessage(email: string, code: string): Message {
  const validity = `Il est valable ${CODE_MINUTES} minutes et ne sert qu’une fois.`;
  const warning = "Ne le donne à personne. Si tu n’as rien demandé, ignore ce message.";
  return {
    to: email,
    subject: `${code} : ton code ${box.name}`,
    text: `Ton code : ${code}\n\n${validity}\n${warning}`,
    html: layout("Ton code de connexion", bigCode(code) + paragraph(validity) + paragraph(warning)),
  };
}

export function receiptMessage(receipt: Receipt): Message {
  const when = `${formatDay(new Date(`${receipt.deliveryDate}T12:00:00Z`))}, ${receipt.time}`;
  const lines = [
    receipt.quantity > 1
      ? `${receipt.firstName}, tes ${receipt.quantity} box sont réservées et payées.`
      : `${receipt.firstName}, ta box est réservée et payée.`,
    `Livraison : ${when}`,
    `Adresse : ${receipt.address}`,
    `Payé : ${formatPrice(receipt.amount)} par Mobile Money`,
    ...(receipt.clue ? [`Indice 2 : « ${receipt.clue} »`] : []),
    `Indice 3 : à ${receipt.clue3At}, dans « Mon compte ».`,
  ];
  return {
    to: receipt.email,
    subject: `Ta box du ${when}`,
    text: `${lines.join("\n")}\nCode à donner au livreur : ${receipt.code}\n\nReçu et facture : ${receipt.url}`,
    html: layout(
      "C’est réservé.",
      lines.map(paragraph).join("") +
        paragraph("Code à donner au livreur :") +
        bigCode(receipt.code) +
        `<p style="margin:0;font-size:15px"><a href="${escape(receipt.url)}" style="color:inherit;font-weight:bold">Voir mon reçu et ma facture</a></p>`,
    ),
  };
}

function resend(key: string, from: string): Mailer {
  async function send(message: Message) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, ...message }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Envoi refusé (${response.status})`);
  }
  return {
    showCode: false,
    sendLoginCode: (email, code) => send(loginCodeMessage(email, code)),
    sendReceipt: (receipt) => send(receiptMessage(receipt)),
  };
}

const simulation: Mailer = {
  showCode: !process.env.VERCEL_ENV,
  async sendLoginCode(email, code) {
    console.info(`[simulation] code pour ${email} : ${code}`);
  },
  async sendReceipt({ email }) {
    console.info(`[simulation] reçu pour ${email}`);
  },
};

/** `null` : aucun envoi possible, donc pas de récupération de compte. */
export function getMailer(): Mailer | null {
  const { RESEND_API_KEY, EMAIL_FROM, EMAIL_PROVIDER, VERCEL_ENV } = process.env;
  // La simulation demandée explicitement passe avant la clé : aucun envoi par surprise en local.
  if (EMAIL_PROVIDER === "simulation" && VERCEL_ENV !== "production") return simulation;
  return RESEND_API_KEY && EMAIL_FROM ? resend(RESEND_API_KEY, EMAIL_FROM) : null;
}
