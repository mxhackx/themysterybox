// Indices de la semaine, proposés à partir de la description et des ingrédients du plat.
import type { Llm, Message } from "./llm";

export const MAX_CLUE = 160;

const LEVELS = [
  "Très vague. Une ambiance ou un geste de cuisine. Aucun ingrédient.",
  "Un peu plus précis : la cuisson ou une texture.",
  "Le plus parlant : on peut presque deviner, mais le plat et son ingrédient principal restent cachés.",
];

const SYSTEM = `Tu écris les indices de « La box du lundi » : un plat secret cuisiné chaque semaine à Cotonou.
Règles :
- Une seule phrase en français, 90 caractères au plus.
- Tutoiement. Mots simples et terre à terre, comme la cheffe qui parle de sa cuisine. Aucune image poétique ni comparaison.
- Jamais le nom du plat, ni le nom d'un ingrédient.
- N'invente rien : aucune durée, aucun moment, aucun geste qui ne soit pas dans la description ou les ingrédients.
- Une affirmation qui parle du plat sans le nommer (« Il… », « Sa… »). Évite de donner des ordres.
- Pas d'emoji, pas de guillemets, pas de point d'exclamation, pas de ton publicitaire ni de jeu.
Exemples du ton : « Il a passé la nuit à mariner. » « Sa sauce a pris tout son temps. » « Garde une serviette près de toi. »
Réponds avec la phrase seule.`;

export type ClueRequest = {
  rank: number; // 0, 1 ou 2
  dish: string;
  description: string;
  ingredients: string;
  /** Les indices déjà écrits, pour ne pas les répéter. */
  others: string[];
};

const words = (text: string) =>
  text
    .toLowerCase()
    .replaceAll("œ", "oe")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .split(/[^a-z]+/)
    .map((word) => word.replace(/[sx]$/, ""))
    .filter(Boolean);

// Mots trop courants pour trahir un plat.
const COMMON = new Set(words("le la les de du des au aux et en un une avec sans sauce plat maison facon feu eau"));

const secretWords = (secrets: string) => words(secrets).filter((word) => word.length > 2 && !COMMON.has(word));

/** Vrai si l'indice reprend un mot du nom du plat ou d'un ingrédient. */
export function revealsSecret(clue: string, secrets: string): boolean {
  const secret = new Set(secretWords(secrets));
  return words(clue).some((word) => secret.has(word));
}

export async function suggestClue(llm: Llm, request: ClueRequest): Promise<string | null> {
  const others = request.others.filter(Boolean);
  const messages: Message[] = [
    { role: "system", content: SYSTEM },
    {
      role: "user",
      content: [
        `Plat (secret) : ${request.dish}`,
        `Description (secrète) : ${request.description}`,
        request.ingredients ? `Ingrédients (secrets) : ${request.ingredients}` : "",
        `Mots interdits : ${secretWords(`${request.dish} ${request.ingredients}`).join(", ")}`,
        others.length ? `Indices déjà écrits, à ne pas répéter : ${others.join(" / ")}` : "",
        `Écris l'indice ${request.rank + 1} sur 3. Niveau : ${LEVELS[request.rank]}`,
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];

  // Le modèle peut se tromper : on vérifie, et on lui laisse trois essais.
  for (let attempt = 0; attempt < 3; attempt++) {
    const answer = await llm(messages, 0.6);
    if (!answer) return null;
    const clue = answer.replace(/^[\s«"“]+|[\s»"”]+$/g, "");
    if (clue && clue.length <= MAX_CLUE && !revealsSecret(clue, `${request.dish} ${request.ingredients}`)) return clue;
  }
  return null;
}
