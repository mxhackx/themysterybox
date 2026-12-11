import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { box } from "@/config/box";
import { SESSION_DAYS } from "@/lib/accounts";

export const metadata: Metadata = {
  title: "Confidentialité",
  description: `Les données que ${box.name} garde, pourquoi, et tes droits.`,
  alternates: { canonical: "/confidentialite" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Confidentialité"
      sections={[
        [
          "Ce qu’on garde",
          [
            "Prénom, nom, e-mail, téléphone, adresse de livraison et, si tu la partages, ta position.",
            "Les allergies que tu déclares, le numéro mobile money débité, l’opérateur et tes commandes.",
            "La photo de profil, si tu en ajoutes une. Une empreinte de ton adresse IP, pour limiter les abus.",
          ],
        ],
        [
          "Pourquoi",
          [
            "Préparer et livrer ta box, bloquer une commande à risque pour tes allergies, encaisser le paiement et t’envoyer ton code et ton reçu.",
            "Aucune donnée n’est vendue ni utilisée pour de la publicité.",
          ],
        ],
        [
          "Qui d’autre les reçoit",
          [
            "FeexPay pour le paiement, Resend pour les e-mails, Vercel et Neon pour l’hébergement. Ces services peuvent être situés hors du Bénin.",
            "Les questions écrites dans le chat sont envoyées à Groq, qui rédige les réponses. N’y mets pas d’informations personnelles.",
          ],
        ],
        [
          "Cookies",
          [`Un seul cookie, pour garder ton compte connecté pendant ${SESSION_DAYS} jours. Aucun traceur ni mesure d’audience.`],
        ],
        [
          "Tes droits",
          [
            `Tu peux demander à voir, corriger ou supprimer tes données en appelant le ${box.contact}.`,
            "La loi n° 2017-20 portant code du numérique au Bénin s’applique. Tu peux saisir l’Autorité de protection des données personnelles (APDP).",
          ],
        ],
      ]}
    />
  );
}
