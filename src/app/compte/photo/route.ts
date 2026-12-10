import { getPhoto } from "@/lib/accounts";
import { getDb } from "@/lib/db";
import { currentAccount } from "@/lib/session";

/** Chacun ne voit que sa propre photo : aucun identifiant dans l'adresse. */
export async function GET() {
  const account = await currentAccount();
  const db = getDb();
  const photo = account && db ? await getPhoto(db, account.id) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-cache" },
  });
}
