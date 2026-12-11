import { describe, expect, it } from "vitest";
import { fieldErrors, parseOrderInput, type OrderInput } from "./order-input";

const valid: OrderInput = {
  weekId: 1,
  slotId: 2,
  allergies: ["aucune"],
  otherAllergy: "",
  quantity: 1,
  operator: "MTN",
  firstName: "Ama",
  lastName: "Dossou",
  email: "ama@exemple.com",
  phone: "01 97 00 00 00",
  payPhone: null,
  address: "Fidjrossè, portail bleu",
  position: null,
};

describe("parseOrderInput", () => {
  it("normalise les numéros", () => {
    const parsed = parseOrderInput({ ...valid, phone: "+229 01 97 00 00 00" });
    expect(parsed?.phone).toBe("0197000000");
  });

  it.each([
    ["sans allergie renseignée", { allergies: [] }],
    ["« Aucune » avec une autre", { allergies: ["aucune", "lait"] }],
    ["« Autre » sans précision", { allergies: ["autre"] }],
    ["opérateur inconnu", { operator: "X" }],
    ["adresse vide malgré la position", { address: " ", position: { latitude: 6, longitude: 2 } }],
    ["position hors limites", { position: { latitude: 200, longitude: 2 } }],
    ["identifiant non entier", { slotId: "2" }],
    ["zéro box", { quantity: 0 }],
    ["trop de box", { quantity: 6 }],
    ["quantité non entière", { quantity: 1.5 }],
  ])("refuse : %s", (_, patch) => {
    expect(parseOrderInput({ ...valid, ...patch })).toBeNull();
  });
});

describe("fieldErrors", () => {
  it("dit combien de chiffres manquent", () => {
    expect(fieldErrors({ ...valid, phone: "01 97 00 00" }).phone).toBe("Il manque 2 chiffres.");
    expect(fieldErrors({ ...valid, phone: "97 00 00 00 00" }).phone).toBe("Le numéro commence par 01.");
  });
});
