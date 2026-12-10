// Cookie de session : à lire dans les pages, à écrire seulement dans une action serveur.
import { cookies } from "next/headers";
import { endSession, getSessionAccount, SESSION_DAYS, type Account } from "./accounts";
import { getDb } from "./db";

const NAME = "session";

/** `null` aussi si la base est absente ou en panne : la page reste consultable. */
export async function currentAccount(): Promise<Account | null> {
  const token = (await cookies()).get(NAME)?.value;
  const db = getDb();
  if (!token || !db) return null;
  try {
    return await getSessionAccount(db, token, new Date());
  } catch (error) {
    console.error("Lecture de la session impossible", error);
    return null;
  }
}

export async function openSession(token: string): Promise<void> {
  (await cookies()).set(NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function closeSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(NAME)?.value;
  const db = getDb();
  if (token && db) await endSession(db, token);
  store.delete(NAME);
}
