import { describe, expect, it } from "vitest";
import { deliverySlots, nextCutoff } from "./schedule";

const cutoffAfter = (iso: string) => nextCutoff(new Date(iso)).toISOString();

describe("nextCutoff", () => {
  // Le 7 décembre 2026 est un lundi ; 12h30 à Cotonou = 11h30 UTC.
  it("vise le jour même avant 12h30 le lundi", () => {
    expect(cutoffAfter("2026-12-07T11:29:59.999Z")).toBe("2026-12-07T11:30:00.000Z");
  });

  it("passe à la semaine suivante dès 12h30 pile", () => {
    expect(cutoffAfter("2026-12-07T11:30:00.000Z")).toBe("2026-12-14T11:30:00.000Z");
  });

  it("utilise le jour local et non le jour UTC", () => {
    // Dimanche 23h30 UTC, déjà lundi 0h30 à Cotonou.
    expect(cutoffAfter("2026-12-06T23:30:00.000Z")).toBe("2026-12-07T11:30:00.000Z");
  });

  it("franchit un changement d'année", () => {
    expect(cutoffAfter("2026-12-29T09:00:00.000Z")).toBe("2027-01-04T11:30:00.000Z");
  });
});

describe("deliverySlots", () => {
  it("découpe 18h à 20h en quatre créneaux", () => {
    expect(deliverySlots()).toEqual([
      { start: "18h00", end: "18h30" },
      { start: "18h30", end: "19h00" },
      { start: "19h00", end: "19h30" },
      { start: "19h30", end: "20h00" },
    ]);
  });
});
