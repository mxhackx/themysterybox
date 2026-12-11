import { describe, expect, it } from "vitest";
import { detectAllergens } from "./detect-allergens";

const dish = { dish: "Plat", description: "", ingredients: "crevettes, arachide" };
const answering = (text: string | null) => () => Promise.resolve(text);

describe("allergènes cherchés par l'IA", () => {
  it("ne garde que les noms de la liste", async () => {
    await expect(detectAllergens(answering("Arachide, crustacés, Licorne."), dish)).resolves.toEqual(["arachide", "Crustacés"]);
    await expect(detectAllergens(answering("Aucun."), dish)).resolves.toEqual([]);
  });

  it("signale une réponse inutilisable plutôt que de conclure qu'il n'y en a pas", async () => {
    await expect(detectAllergens(answering("Je ne peux pas aider."), dish)).resolves.toBeNull();
    await expect(detectAllergens(answering(null), dish)).resolves.toBeNull();
  });
});
