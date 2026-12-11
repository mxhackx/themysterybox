import { createHash } from "node:crypto";
import { headers } from "next/headers";

/**
 * Empreinte de l'adresse du visiteur, pour limiter les abus sans la conserver.
 * Vercel réécrit `x-forwarded-for` : le visiteur ne peut pas le falsifier en ligne.
 * `scope` sépare les compteurs d'un usage à l'autre.
 */
export async function clientIpHash(scope: string | number): Promise<string> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return createHash("sha256").update(`${scope}:${ip}`).digest("hex");
}
