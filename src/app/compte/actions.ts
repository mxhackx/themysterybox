"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { requestLoginCode, savePhoto, verifyLoginCode } from "@/lib/accounts";
import { getDb } from "@/lib/db";
import { getMailer } from "@/lib/mailer";
import { closeSession, currentAccount, openSession } from "@/lib/session";

// Chaque fonction exportée ici est un point d'entrée public.

const isEmail = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

export type SendCodeResult =
  | { ok: true; simulationCode: string | null }
  | { ok: false; error: "invalid" | "wait" | "unavailable" };

export async function sendCode(email: unknown): Promise<SendCodeResult> {
  const db = getDb();
  const mailer = getMailer();
  if (!db || !mailer) return { ok: false, error: "unavailable" };
  if (!isEmail(email)) return { ok: false, error: "invalid" };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ipHash = createHash("sha256").update(`code:${ip}`).digest("hex");
  const request = await requestLoginCode(db, email, ipHash, new Date());
  if (request.status === "wait") return { ok: false, error: "wait" };

  const { code } = request;
  // Envoi après la réponse : sa durée ne dit pas si le compte existe.
  if (code) after(() => mailer.sendLoginCode(email.trim(), code));
  return { ok: true, simulationCode: mailer.name === "simulation" ? code : null };
}

export async function confirmCode(email: unknown, code: unknown): Promise<boolean> {
  const db = getDb();
  if (!db || !isEmail(email) || typeof code !== "string" || !/^\d{6}$/.test(code)) return false;
  const token = await verifyLoginCode(db, email, code, new Date());
  if (!token) return false;
  await openSession(token);
  return true;
}

export async function changePhoto(form: unknown): Promise<boolean> {
  const db = getDb();
  const account = await currentAccount();
  if (!db || !account || !(form instanceof FormData)) return false;
  const file = form.get("photo");
  if (!(file instanceof Blob)) return false;
  const saved = await savePhoto(db, account.id, Buffer.from(await file.arrayBuffer()));
  if (saved) refresh();
  return saved;
}

export async function logout(): Promise<void> {
  await closeSession();
}
