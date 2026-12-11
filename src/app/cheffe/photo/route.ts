import { getChefPhoto } from "@/lib/chef";
import { getDb } from "@/lib/db";

/** Photo publique de l'accueil. L'adresse porte une version : elle peut rester en cache. */
export async function GET() {
  const db = getDb();
  const photo = db ? await getChefPhoto(db) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
