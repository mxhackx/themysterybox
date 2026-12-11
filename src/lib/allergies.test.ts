import { describe, expect, it } from "vitest";
import { cleanAllergens, conflicts, toggleAllergy } from "./allergies";

const week = ["poisson", "arachide"];

describe("conflicts", () => {
  it("bloque un allergène coché", () => {
    expect(conflicts(["lait", "poisson"], "", week)).toEqual(["poisson"]);
  });

  it.each(["cacahuète", "Cacahouètes", "ARACHIDES", "les poissons"])(
    "bloque « %s » écrit dans le champ libre",
    (text) => {
      expect(conflicts(["autre"], text, week)).toHaveLength(1);
    },
  );

  it("laisse passer le reste", () => {
    expect(conflicts(["autre", "gluten"], "kiwi", week)).toEqual([]);
    expect(conflicts(["autre"], "laitue", ["lait"])).toEqual([]);
  });

  it("ignore le texte si « Autre » n'est pas coché", () => {
    expect(conflicts(["aucune"], "poisson", week)).toEqual([]);
  });
});

describe("allergènes ajoutés par l'équipe", () => {
  it.each([
    ["Crustacés", "crevettes"],
    ["Crevette", "les crustacés"],
    ["Kiwi", "kiwis"],
    ["Fruits à coque", "noix de cajou"],
  ])("bloque « %s » face à « %s »", (allergen, text) => {
    expect(conflicts(["autre"], text, [allergen])).toEqual([allergen]);
  });

  it("ne confond pas des mots proches et supporte les signes", () => {
    expect(conflicts(["autre"], "kiwano", ["Kiwi"])).toEqual([]);
    expect(conflicts(["autre"], "menthe", ["Thé (vert)"])).toEqual([]);
  });

  it("range les saisies sans doublon", () => {
    expect(cleanAllergens([" poisson", "Œuf", "oeuf", "sésame", "Sésame", "aucune", ""])).toEqual(["poisson", "oeuf", "Sésame"]);
    expect(cleanAllergens(["x".repeat(31)])).toBeNull();
  });
});

describe("toggleAllergy", () => {
  it("rend « Aucune » exclusive", () => {
    expect(toggleAllergy(["lait", "gluten"], "aucune")).toEqual(["aucune"]);
    expect(toggleAllergy(["aucune"], "lait")).toEqual(["lait"]);
  });
});
