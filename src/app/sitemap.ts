import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl}/`, changeFrequency: "weekly" },
    { url: `${siteUrl}/commander`, changeFrequency: "weekly" },
    { url: `${siteUrl}/mentions-legales`, changeFrequency: "yearly" },
    { url: `${siteUrl}/confidentialite`, changeFrequency: "yearly" },
  ];
}
