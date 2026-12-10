import type { Metadata, Viewport } from "next";
import { Gasoek_One, Manrope } from "next/font/google";
import { connection } from "next/server";
import { box } from "@/config/box";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
const gasoek = Gasoek_One({ variable: "--font-gasoek", weight: "400", subsets: ["latin"] });

const description = `Un plat secret chaque lundi, livré chaud le soir à ${box.city}. Commande avant 12h30.`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: box.name, template: `%s | ${box.name}` },
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "fr_FR", siteName: box.name, title: box.name, description },
};

export const viewport: Viewport = { themeColor: "#9c5436", colorScheme: "dark" };

export default async function RootLayout({ children, modal }: LayoutProps<"/">) {
  // Rendu à chaque requête : le nonce de la CSP ne peut pas être pré-généré.
  await connection();

  return (
    <html lang="fr" className={`${manrope.variable} ${gasoek.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        {children}
        {modal}
      </body>
    </html>
  );
}
