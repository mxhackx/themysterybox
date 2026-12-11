// Chat de l'accueil. Il discute librement, mais le modèle ne reçoit que des informations publiques :
// ni le nom du plat, ni sa description, ni l'indice réservé aux clients. Il ne peut pas les révéler.
import type { Pool } from "pg";
import { box } from "@/config/box";
import { allergenLabel } from "./allergies";
import { formatPrice } from "./format";
import type { Message } from "./llm";
import type { OpenWeek } from "./orders";
import { describeTimetable, type Timetable } from "./schedule";

export const MAX_QUESTION = 300;
const MAX_ANSWER = 2000;
const HISTORY = 12;
const PER_HOUR_PER_IP = 40;
const PER_DAY = 600; // plafond de dépense, tous visiteurs confondus

export function chatSystemPrompt(
  week: OpenWeek | null,
  timetable: Timetable,
  about: { chef: { name: string; presentation: string }; pastDishes: string[] },
): string {
  const t = describeTimetable(timetable);
  const allergens = week?.allergens.map(allergenLabel) ?? [];
  const price = formatPrice(week?.price ?? box.priceXof);
  const facts = [
    `Le chef s'appelle ${about.chef.name}. ${about.chef.presentation}`.trim(),
    about.pastDishes.length ? `Plats déjà servis les semaines passées : ${about.pastDishes.join(", ")}.` : "",
    `Un seul plat par semaine, secret jusqu'à l'ouverture de la box. Il est cuisiné le ${t.weekday} à ${box.city}.`,
    `Commande en ligne avant ${t.closing} (heure du Bénin). Livraison le ${t.weekday} entre ${t.from} et ${t.to}, par créneaux de 30 minutes.`,
    `Livraison à ${box.city} seulement. ${week?.stock ?? box.weeklyStock} box par livraison.`,
    `Prix : ${price}, livraison comprise.`,
    `Paiement par mobile money : MTN, Moov ou Celtiis.`,
    `Une box payée n'est pas remboursée.`,
    `Contact de l'équipe, par téléphone : ${box.contact}. Recopie-le exactement, sans ajouter d'espaces. Donne ce numéro pour un problème de commande, une réclamation ou une question à laquelle tu ne peux pas répondre.`,
    `Données personnelles : le site garde nom, e-mail, téléphone, adresse, allergies et commandes, pour livrer et encaisser ; rien n'est vendu. FeexPay traite le paiement. Les questions du chat passent par Groq. Pour voir, corriger ou supprimer ses données, appeler le numéro de contact.`,
    `En bas de page : les liens « Mentions légales » et « Confidentialité ».`,
    `Pour commander : bouton « Réserve ta box ». Jusqu'à ${box.maxPerOrder} box par commande, même adresse et même créneau. Le compte se crée à la commande, la connexion se fait par un code reçu par e-mail.`,
    `Après paiement, un code de livraison est donné : le livreur le demande.`,
    `Indices : le 1 est sur l'accueil, le 2 s'ouvre quand la commande est payée, le 3 arrive 30 minutes avant ton créneau, quand la commande est payée (à 18h30 pour une livraison à 19h). On les retrouve dans « Mon compte ».`,
    week
      ? [
          `Les commandes sont ouvertes. Box restantes : ${week.remaining}.`,
          allergens.length ? `Allergènes de la box de cette semaine : ${allergens.join(", ")}.` : "",
          week.clues[0] ? `Indice 1 : ${week.clues[0]}` : "",
        ]
          .filter(Boolean)
          .join(" ")
      : "Les commandes ne sont pas ouvertes pour le moment.",
  ];

  return `Tu discutes avec les visiteurs du site « ${box.name} ». Tu es chaleureux, curieux et utile, avec un peu d'humour.
Ton : français (ou la langue du visiteur), tutoiement, phrases simples. La fenêtre de chat est petite : deux ou trois phrases en général, et jamais plus de 900 caractères, même pour une recette (va à l'essentiel et propose de détailler). Pas de markdown ni de formules commerciales.
Tu peux parler de tout ce qui touche à la table : cuisine béninoise et d'ailleurs, recettes, ingrédients, accompagnements, boissons, conservation, idées de repas. Tu peux aussi bavarder et répondre brièvement aux questions courantes. Refuse seulement ce qui est dangereux, illégal, injurieux ou intime.
Le plat de la semaine : tu ne le connais pas, dis-le franchement. Tu peux jouer aux devinettes avec le visiteur à partir de l'indice 1, mais tu ne confirmes ni n'infirmes jamais une proposition.
Sur le service (prix, horaires, livraison, paiement, remboursement, contacts), tiens-toi aux informations ci-dessous. Si elles ne le disent pas, dis que tu ne sais pas. N'invente aucune adresse, aucun numéro, aucune promesse, rien sur le chef.
Allergies : cite les allergènes indiqués, dis que le formulaire de commande bloque en cas de risque, ne garantis jamais qu'un plat est sans danger et ne donne pas d'avis médical.

Informations :
- ${facts.filter(Boolean).join("\n- ")}`;
}

/** Ce que le navigateur envoie n'est pas fiable : formes, rôles et tailles sont revus ici. */
export function cleanHistory(input: unknown): Message[] | null {
  if (!Array.isArray(input) || input.length === 0) return null;
  const messages: Message[] = [];
  for (const item of input.slice(-HISTORY)) {
    const { role, content } = (item ?? {}) as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim();
    if (!text || text.length > (role === "user" ? MAX_QUESTION : MAX_ANSWER)) return null;
    messages.push({ role, content: text });
  }
  return messages.at(-1)?.role === "user" ? messages : null;
}

export const cleanAnswer = (text: string) => text.replace(/\*\*|__|`|^#+ */gm, "").slice(0, MAX_ANSWER).trim();

async function count(db: Pool, key: string, windowStart: Date): Promise<number> {
  const { rows } = await db.query(
    `insert into chat_quota (cle, fenetre) values ($1, $2)
     on conflict (cle, fenetre) do update set total = chat_quota.total + 1
     returning total`,
    [key, windowStart],
  );
  return rows[0].total;
}

/** Compte la demande ; faux si le visiteur ou le site a atteint sa limite. */
export async function takeQuota(db: Pool, ipHash: string, now: Date): Promise<boolean> {
  const hour = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000);
  const day = new Date(Math.floor(now.getTime() / 86_400_000) * 86_400_000);
  if ((await count(db, ipHash, hour)) > PER_HOUR_PER_IP) return false;
  await db.query("delete from chat_quota where fenetre < $1", [new Date(day.getTime() - 86_400_000)]);
  return (await count(db, "*", day)) <= PER_DAY;
}
