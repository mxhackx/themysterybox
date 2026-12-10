import { describe, expect, it } from "vitest";
import { conflicts, toggleAllergy } from "./allergies";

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

describe("toggleAllergy", () => {
  it("rend « Aucune » exclusive", () => {
    expect(toggleAllergy(["lait", "gluten"], "aucune")).toEqual(["aucune"]);
    expect(toggleAllergy(["aucune"], "lait")).toEqual(["lait"]);
  });
});
