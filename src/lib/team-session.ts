// Cookie de l'équipe, distinct de celui des clients.
import { cookies } from "next/headers";
import { getDb } from "./db";
import { endTeamSession, getTeamEmail, TEAM_SESSION_HOURS } from "./team";

const NAME = "equipe";

export async function currentTeamEmail(): Promise<string | null> {
  const token = (await cookies()).get(NAME)?.value;
  const db = getDb();
  return token && db ? getTeamEmail(db, token, new Date()) : null;
}

export async function openTeamSession(token: string): Promise<void> {
  (await cookies()).set(NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: TEAM_SESSION_HOURS * 60 * 60,
  });
}

export async function closeTeamSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(NAME)?.value;
  const db = getDb();
  if (token && db) await endTeamSession(db, token);
  store.delete(NAME);
}
