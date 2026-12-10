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

// Mots reconnus dans le champ libre. En cas de doute, on bloque.
const synonyms: Record<string, RegExp> = {
  poisson: /\bpoissons?\b/,
  arachide: /\b(arachides?|cacahu\w*|cacahouet\w*)/,
  gluten: /\b(gluten|ble|froment)\b/,
  lait: /\b(lait|laits|lactose|laitiers?)\b/,
  oeuf: /\boeufs?\b/,
};

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll("œ", "oe")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

/** Allergènes de la box qui concernent ce client. */
export function conflicts(
  selected: readonly AllergyId[],
  other: string,
  boxAllergens: readonly string[],
): string[] {
  const text = selected.includes("autre") ? normalize(other) : "";
  return boxAllergens.filter((allergen) => {
    const pattern = synonyms[allergen];
    const inText = pattern ? pattern.test(text) : text.includes(normalize(allergen));
    return (selected as readonly string[]).includes(allergen) || inText;
  });
}

/** « Aucune » est exclusive. */
export function toggleAllergy(selected: readonly AllergyId[], id: AllergyId): AllergyId[] {
  if (selected.includes(id)) return selected.filter((a) => a !== id);
  if (id === "aucune") return ["aucune"];
  return [...selected.filter((a) => a !== "aucune"), id];
}
