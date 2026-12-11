"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { SendCodeResult } from "@/app/compte/actions";
import { consumeCode, issueCode, normalizeEmail } from "@/lib/accounts";
import { saveChef } from "@/lib/chef";
import { suggestClue } from "@/lib/clues";
import { allergenLabel, cleanAllergens } from "@/lib/allergies";
import { getDb } from "@/lib/db";
import { detectAllergens } from "@/lib/detect-allergens";
import { saveDishPhoto } from "@/lib/dishes";
import { getLlm } from "@/lib/llm";
import { getMailer } from "@/lib/mailer";
import { createTeamSession, createWeek, isTeamEmail, moveOrder, updateWeek, validateDelivery } from "@/lib/team";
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
  let allergens = [...form.getAll("allergens").map(String), ...text("otherAllergens").split(",")];

  // Avant d'enregistrer, pour que les allergènes trouvés partent avec le reste.
  const allergensAi = form.get("allergensAi") === "on";
  let note = "";
  let warning = false;
  const llm = allergensAi ? getLlm() : null;
  if (llm) {
    const found = await detectAllergens(llm, {
      dish: text("dish").slice(0, 120),
      description: text("description").slice(0, 600),
      ingredients: text("ingredients").slice(0, 600),
    });
    if (found) {
      const known = cleanAllergens(allergens) ?? [];
      const added = found.filter((a) => !known.includes(a));
      allergens = [...allergens, ...added];
      note = added.length ? ` Ajoutés par l’IA : ${added.map(allergenLabel).join(", ")}.` : " L’IA n’a rien ajouté.";
    } else {
      warning = true;
      note = " L’IA n’a pas pu chercher les allergènes : vérifie-les à la main.";
    }
  }

  const error = await updateWeek(
    db,
    Number(form.get("weekId")),
    {
      day: text("day"),
      closesAt: text("closesAt"),
      start: text("start"),
      end: text("end"),
      dish: text("dish"),
      description: text("description"),
      ingredients: text("ingredients"),
      clues: [text("clue1"), text("clue2"), text("clue3")],
      allergens,
      allergensAi,
      price: Number(form.get("price")),
      stock: Number(form.get("stock")),
      slots: [...form.keys()]
        .filter((name) => name.startsWith("slot-"))
        .map((name) => ({ id: Number(name.slice(5)), capacity: Number(form.get(name)) })),
    },
    new Date(),
  );
  if (error) return { ok: false, text: error };
  refresh();
  return { ok: !warning, text: `Enregistré.${note}` };
}

/** Propose un indice. Le plat, sa description et ses ingrédients partent chez Groq ; rien n'est enregistré. */
export async function generateClue(form: FormData): Promise<FormMessage> {
  if (!(await teamDb())) return DENIED;
  const llm = getLlm();
  if (!llm) return { ok: false, text: "La génération n’est pas activée." };
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const rank = Number(form.get("rank"));
  const description = text("description").slice(0, 600);
  if (![0, 1, 2].includes(rank)) return { ok: false, text: "Indice inconnu." };
  const ingredients = text("ingredients").slice(0, 600);
  if (!description && !ingredients) return { ok: false, text: "Écris d’abord la description ou les ingrédients." };

  const clue = await suggestClue(llm, {
    rank,
    dish: text("dish").slice(0, 120),
    description,
    ingredients,
    others: [0, 1, 2].filter((i) => i !== rank).map((i) => text(`clue${i + 1}`).slice(0, 160)),
  });
  return clue ? { ok: true, text: clue } : { ok: false, text: "Pas de proposition, réessaie." };
}

export async function saveWeekPhoto(form: FormData): Promise<FormMessage> {
  const db = await teamDb();
  if (!db) return DENIED;
  const file = form.get("photo");
  if (!(file instanceof Blob)) return { ok: false, text: "Choisis d’abord une photo." };
  const error = await saveDishPhoto(db, Number(form.get("weekId")), Buffer.from(await file.arrayBuffer()));
  if (error) return { ok: false, text: error };
  refresh();
  return { ok: true, text: "Photo enregistrée." };
}

export async function saveChefProfile(form: FormData): Promise<FormMessage> {
  const db = await teamDb();
  if (!db) return DENIED;
  const file = form.get("photo");
  const photo = file instanceof Blob ? Buffer.from(await file.arrayBuffer()) : null;
  const error = await saveChef(db, { name: String(form.get("name") ?? ""), presentation: String(form.get("presentation") ?? "") }, photo);
  if (error) return { ok: false, text: error };
  refresh();
  return { ok: true, text: "Enregistré." };
}

export async function moveStage(form: FormData): Promise<FormMessage> {
  const db = await teamDb();
  if (!db) return DENIED;
  const moved = await moveOrder(db, String(form.get("orderId")), Number(form.get("stage")));
  if (!moved) return { ok: false, text: "Déplacement impossible, recharge la page." };
  refresh();
  return { ok: true, text: "Déplacée." };
}

export async function deliver(form: FormData): Promise<FormMessage> {
  const db = await teamDb();
  if (!db) return DENIED;
  const done = await validateDelivery(db, String(form.get("orderId")), String(form.get("code")));
  if (!done) return { ok: false, text: "Code faux." };
  refresh();
  return { ok: true, text: "Livrée." };
}
