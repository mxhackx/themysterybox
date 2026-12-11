"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getChef } from "@/lib/chef";
import { chatSystemPrompt, cleanAnswer, cleanHistory, takeQuota } from "@/lib/chat";
import { getDb } from "@/lib/db";
import { listPastDishes } from "@/lib/dishes";
import { getLlm } from "@/lib/llm";
import { getOpenWeek, getTimetable } from "@/lib/orders";
import { defaultTimetable } from "@/lib/schedule";

export type ChatReply = { ok: boolean; text: string };

const UNAVAILABLE: ChatReply = { ok: false, text: "Je ne peux pas répondre pour le moment. Réessaie plus tard." };

/** Point d'entrée public : entrée vérifiée et nombre de demandes limité. */
export async function askBox(history: unknown): Promise<ChatReply> {
  const db = getDb();
  const llm = getLlm();
  const messages = cleanHistory(history);
  if (!db || !llm || !messages) return UNAVAILABLE;

  try {
    const now = new Date();
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const ipHash = createHash("sha256").update(`chat:${ip}`).digest("hex");
    if (!(await takeQuota(db, ipHash, now))) return { ok: false, text: "Ça fait beaucoup de questions. Reviens dans une heure." };

    const week = await getOpenWeek(db, now);
    const timetable = (await getTimetable(db, now)) ?? defaultTimetable(now);
    const about = {
      chef: await getChef(db),
      pastDishes: (await listPastDishes(db, now)).map((past) => past.dish),
    };
    const answer = await llm([{ role: "system", content: chatSystemPrompt(week, timetable, about) }, ...messages], 0.6);
    return answer ? { ok: true, text: cleanAnswer(answer) } : UNAVAILABLE;
  } catch (error) {
    console.error("Réponse du chat impossible", error);
    return UNAVAILABLE;
  }
}
