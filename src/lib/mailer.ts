import { box } from "@/config/box";
import { CODE_MINUTES } from "./accounts";

export type Mailer = {
  /** Vrai seulement en local, sans envoi réel : jamais sur un déploiement Vercel. */
  showCode: boolean;
  sendLoginCode(email: string, code: string): Promise<void>;
};

function resend(key: string, from: string): Mailer {
  return {
    showCode: false,
    async sendLoginCode(email, code) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: email,
          subject: `${code} : ton code ${box.name}`,
          text: `Ton code : ${code}\n\nIl est valable ${CODE_MINUTES} minutes. Si tu n’as rien demandé, ignore ce message.`,
        }),
      });
      if (!response.ok) throw new Error(`Envoi refusé (${response.status})`);
    },
  };
}

const simulation: Mailer = {
  showCode: !process.env.VERCEL_ENV,
  async sendLoginCode(email, code) {
    console.info(`[simulation] code pour ${email} : ${code}`);
  },
};

/** `null` : aucun envoi possible, donc pas de récupération de compte. */
export function getMailer(): Mailer | null {
  const { RESEND_API_KEY, EMAIL_FROM, EMAIL_PROVIDER, VERCEL_ENV } = process.env;
  if (RESEND_API_KEY && EMAIL_FROM) return resend(RESEND_API_KEY, EMAIL_FROM);
  return EMAIL_PROVIDER === "simulation" && VERCEL_ENV !== "production" ? simulation : null;
}
