import { box } from "@/config/box";
import { siteUrl } from "@/lib/site";

/** Données structurées (schema.org) lues par les moteurs de recherche. Rien de secret ici. */
export function ProductData({ price, week }: { price: number; week: { remaining: number } | null }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: box.name,
    description: `Un plat secret chaque semaine, livré chaud à ${box.city}.`,
    image: `${siteUrl}/3d/box.webp`,
    brand: { "@type": "Brand", name: box.name },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/commander`,
      price,
      priceCurrency: "XOF",
      availability: `https://schema.org/${week ? (week.remaining > 0 ? "InStock" : "SoldOut") : "OutOfStock"}`,
      areaServed: box.city,
    },
  };
  // `<` échappé : aucun texte ne peut refermer la balise.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
