import { describe, expect, it } from "vitest";
import { revealsSecret, suggestClue } from "./clues";
import type { Llm } from "./llm";

const request = { rank: 0, dish: "Poisson braisé sauce arachide", description: "Braisé au feu de bois.", ingredients: "Tilapia, piment", others: [] };
const answers = (...list: string[]): Llm => async () => list.shift() ?? null;

describe("indices", () => {
  it("repère un mot secret, mais pas les mots courants", () => {
    expect(revealsSecret("Les poissons ont bien nagé.", request.dish)).toBe(true);
    expect(revealsSecret("Sa sauce a pris tout son temps.", request.dish)).toBe(false);
  });

  it("écarte la proposition qui trahit le plat et retire les guillemets", async () => {
    await expect(suggestClue(answers("Le piment pique.", "« Le feu a fait son travail. »"), request)).resolves.toBe(
      "Le feu a fait son travail.",
    );
  });

  it("ne propose rien si le modèle insiste ou ne répond pas", async () => {
    await expect(suggestClue(answers("Du poisson.", "Encore du poisson.", "Toujours du poisson."), request)).resolves.toBeNull();
    await expect(suggestClue(answers(), request)).resolves.toBeNull();
  });
});
