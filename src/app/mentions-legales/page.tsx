import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { box } from "@/config/box";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: `Éditeur, hébergement et conditions de commande de ${box.name}.`,
  alternates: { canonical: "/mentions-legales" },
};

export default function LegalNoticePage() {
  const { seller } = box;
  // Les mentions non renseignées dans la configuration n'apparaissent pas.
  const publisher = [
    `${seller.name || box.name}, ${seller.address || box.city}, Bénin.`,
    seller.taxId && `IFU : ${seller.taxId}`,
    seller.register && `RCCM : ${seller.register}`,
    `Contact : ${box.contact}`,
  ].filter(Boolean) as string[];

  return (
    <LegalPage
      title="Mentions légales"
      sections={[
        ["Éditeur du site", publisher],
        ["Hébergement", ["Site : Vercel Inc. (vercel.com).", "Base de données : Neon (neon.com)."]],
        [
          "Commandes",
          [
            `Les prix sont en francs CFA, livraison comprise, à ${box.city} seulement.`,
            "Le plat est secret, sa composition en allergènes ne l’est pas : elle est vérifiée avant le paiement.",
            "Le paiement se fait par mobile money. La commande n’est confirmée qu’une fois le paiement reçu.",
            "Une box payée n’est pas remboursée. En cas de problème, appelle le numéro de contact.",
          ],
        ],
        ["Contenus", ["Les textes, les images et le nom du site ne peuvent pas être repris sans accord."]],
      ]}
    />
  );
}
