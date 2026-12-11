import type { Metadata, Viewport } from "next";
import { Gasoek_One, Great_Vibes, Manrope } from "next/font/google";
import { connection } from "next/server";
import { box } from "@/config/box";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
const script = Great_Vibes({ variable: "--font-script", weight: "400", subsets: ["latin"] });
// Titres du formulaire de commande seulement : chargée quand on l'ouvre.
const gasoek = Gasoek_One({ variable: "--font-gasoek", weight: "400", subsets: ["latin"], preload: false });

const description = `Un plat secret chaque semaine, livré chaud à ${box.city}. Réserve ta box en ligne.`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: box.name, template: `%s | ${box.name}` },
  description,
  openGraph: { type: "website", locale: "fr_FR", siteName: box.name, title: box.name, description },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default async function RootLayout({ children, modal }: LayoutProps<"/">) {
  // Rendu à chaque requête : le nonce de la CSP ne peut pas être pré-généré.
  await connection();

  return (
    <html lang="fr" className={`${manrope.variable} ${script.variable} ${gasoek.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        {children}
        {modal}
      </body>
    </html>
  );
}
