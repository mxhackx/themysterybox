"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { SendCodeResult } from "@/app/compte/actions";
import { consumeCode, issueCode, normalizeEmail } from "@/lib/accounts";
import { saveChef } from "@/lib/chef";
import { getDb } from "@/lib/db";
import { getMailer } from "@/lib/mailer";
import { createTeamSession, createWeek, isTeamEmail, updateWeek, validateDelivery } from "@/lib/team";
import { closeTeamSession, currentTeamEmail, openTeamSession } from "@/lib/team-session";

// Chaque fonction exportée ici est un point d'entrée public : toutes vérifient l'accès.

/** Les codes de l'équipe sont rangés à part de ceux des clients. */
const key = (email: string) => `equipe:${normalizeEmail(email)}`;

export async function sendTeamCode(email: unknown): Promise<SendCodeResult> {
  const db = getDb();
  const mailer = getMailer();
  if (!db || !mailer) return { ok: false, error: "unavailable" };
  if (typeof email !== "string" || email.length > 254 || !email.includes("@")) return { ok: false, error: "invalid" };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ipHash = createHash("sha256").update(`equipe:${ip}`).digest("hex");
  const code = await issueCode(db, key(email), ipHash, new Date());
  if (!code) return { ok: false, error: "wait" };

  const allowed = isTeamEmail(email);
  if (allowed) after(() => mailer.sendLoginCode(email.trim(), code));
  return { ok: true, simulationCode: allowed && mailer.showCode ? code : null };
}

export async function confirmTeamCode(email: unknown, code: unknown): Promise<boolean> {
  const db = getDb();
  if (!db || typeof email !== "string" || typeof code !== "string" || !isTeamEmail(email)) return false;
  const now = new Date();
  if (!(await consumeCode(db, key(email), code, now))) return false;
  await openTeamSession(await createTeamSession(db, email, now));
  return true;
}

export async function teamLogout(): Promise<void> {
  await closeTeamSession();
}

async function teamDb() {
  const db = getDb();
  return db && (await currentTeamEmail()) ? db : null;
}

export type FormMessage = { ok: boolean; text: string };

const DENIED: FormMessage = { ok: false, text: "Session expirée, reconnecte-toi." };

export async function prepareWeek(): Promise<void> {
  const db = await teamDb();
  if (!db) return;
  const id = await createWeek(db, new Date());
  // Une semaine neuve est d'abord à remplir.
  redirect(`/equipe?vue=semaine&semaine=${id}`);
}

export async function saveWeek(form: FormData): Promise<FormMessage> {
  const db = await teamDb();
  if (!db) return DENIED;
  const text = (name: string) => String(form.get(name) ?? "");
  const error = await updateWeek(
    db,
    Number(form.get("weekId")),
    {
      dish: text("dish"),
      description: text("description"),
      clues: [text("clue1"), text("clue2"), text("clue3")],
      allergens: form.getAll("allergens").map(String),
      price: Number(form.get("price")),
      slots: [...form.keys()]
        .filter((name) => name.startsWith("slot-"))
        .map((name) => ({ id: Number(name.slice(5)), capacity: Number(form.get(name)) })),
    },
    new Date(),
  );
  if (error) return { ok: false, text: error };
  refresh();
  return { ok: true, text: "Enregistré." };
}

export async function saveChefProfile(form: FormData): Promise<FormMessage> {
  const db = await teamDb();
  if (!db) return DENIED;
  const file = form.get("photo");
  const photo = file instanceof Blob ? Buffer.from(await file.arrayBuffer()) : null;
  const error = await saveChef(db, String(form.get("name") ?? ""), photo);
  if (error) return { ok: false, text: error };
  refresh();
  return { ok: true, text: "Enregistré." };
}

export async function deliver(form: FormData): Promise<FormMessage> {
  const db = await teamDb();
  if (!db) return DENIED;
  const done = await validateDelivery(db, String(form.get("orderId")), String(form.get("code")));
  if (!done) return { ok: false, text: "Code faux." };
  refresh();
  return { ok: true, text: "Livrée." };
}
