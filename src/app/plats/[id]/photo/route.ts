import { getDb } from "@/lib/db";
import { getDishPhoto } from "@/lib/dishes";
import { currentTeamEmail } from "@/lib/team-session";

/** Photo d'un plat : publique après la livraison, réservée à l'équipe avant. */
export async function GET(_request: Request, context: RouteContext<"/plats/[id]/photo">) {
  const { id } = await context.params;
  const db = getDb();
  const found = db && /^\d{1,9}$/.test(id) ? await getDishPhoto(db, Number(id), new Date()) : null;
  // Même réponse pour « pas de photo » et « pas encore » : l'adresse ne renseigne sur rien.
  if (!found || (!found.public && !(await currentTeamEmail()))) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(found.photo), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": found.public ? "public, max-age=31536000, immutable" : "private, no-store",
    },
  });
}
