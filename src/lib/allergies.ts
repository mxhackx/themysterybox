export const ALLERGIES = [
  { id: "aucune", label: "Aucune" },
  { id: "poisson", label: "Poisson" },
  { id: "arachide", label: "Arachide" },
  { id: "gluten", label: "Gluten" },
  { id: "lait", label: "Lait" },
  { id: "oeuf", label: "Œuf" },
  { id: "autre", label: "Autre" },
] as const;

export type AllergyId = (typeof ALLERGIES)[number]["id"];

export const isAllergyId = (value: unknown): value is AllergyId =>
  ALLERGIES.some((a) => a.id === value);

/** Allergènes courants que l'équipe peut ajouter sous « Autre », et que l'IA sait chercher. */
export const EXTRA_ALLERGENS = [
  "Crustacés",
  "Mollusques",
  "Soja",
  "Sésame",
  "Fruits à coque",
  "Céleri",
  "Moutarde",
  "Lupin",
  "Sulfites",
] as const;

export const MAX_ALLERGENS = 20;
export const MAX_ALLERGEN_LENGTH = 30;

// Mots reconnus dans le champ libre. En cas de doute, on bloque.
const synonyms: Record<string, RegExp> = {
  poisson: /\bpoissons?\b/,
  arachide: /\b(arachides?|cacahu\w*|cacahouet\w*)/,
  gluten: /\b(gluten|ble|froment)\b/,
  lait: /\b(lait|laits|lactose|laitiers?)\b/,
  oeuf: /\boeufs?\b/,
  crustaces: /\b(crustaces?|crevettes?|crabes?|ecrevisses?|gambas|homards?|langoustes?|langoustines?)\b/,
  mollusques: /\b(mollusques?|moules?|huitres?|calamars?|poulpes?|seiches?|escargots?)\b/,
  soja: /\bsoja\b/,
  sesame: /\bsesame\b/,
  "fruits a coque": /\b(fruits? a coques?|noix|noisettes?|amandes?|cajous?|pistaches?)\b/,
  celeri: /\bceleris?\b/,
  moutarde: /\bmoutardes?\b/,
  lupin: /\blupins?\b/,
  sulfites: /\bsulfites?\b/,
};

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll("œ", "oe")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

export const allergenLabel = (value: string) => ALLERGIES.find((a) => a.id === value)?.label ?? value;

/** Comment reconnaître un allergène de la box dans ce que le client écrit. */
function pattern(allergen: string): RegExp {
  const name = normalize(allergen);
  // « crevette » ajoutée par l'équipe vaut pour toute la famille des crustacés.
  const family = synonyms[name] ?? Object.values(synonyms).find((p) => p.test(name));
  if (family) return family;
  const word = name.replace(/[sx]$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z])${word}[sx]?($|[^a-z])`);
}

/** Allergènes de la box qui concernent ce client. */
export function conflicts(
  selected: readonly AllergyId[],
  other: string,
  boxAllergens: readonly string[],
): string[] {
  const text = selected.includes("autre") ? normalize(other) : "";
  return boxAllergens.filter(
    (allergen) => (selected as readonly string[]).includes(allergen) || pattern(allergen).test(text),
  );
}

/**
 * Allergènes saisis par l'équipe : les cinq courants sous leur identifiant, les autres tels quels,
 * sans doublon. `null` si la liste est invalide.
 */
export function cleanAllergens(values: readonly string[]): string[] | null {
  const found = new Map<string, string>();
  for (const value of values) {
    const text = value.trim().replace(/\s+/g, " ");
    if (!text) continue;
    if (text.length > MAX_ALLERGEN_LENGTH) return null;
    const name = normalize(text);
    const known = ALLERGIES.find((a) => normalize(a.id) === name || normalize(a.label) === name);
    if (known?.id === "aucune" || known?.id === "autre") continue;
    const key = known?.id ?? name.replace(/s$/, "");
    if (!found.has(key)) found.set(key, known?.id ?? text.charAt(0).toUpperCase() + text.slice(1));
  }
  return found.size > MAX_ALLERGENS ? null : [...found.values()];
}

/** « Aucune » est exclusive. */
export function toggleAllergy(selected: readonly AllergyId[], id: AllergyId): AllergyId[] {
  if (selected.includes(id)) return selected.filter((a) => a !== id);
  if (id === "aucune") return ["aucune"];
  return [...selected.filter((a) => a !== "aucune"), id];
}
