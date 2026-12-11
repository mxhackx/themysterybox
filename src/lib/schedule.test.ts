import { describe, expect, it } from "vitest";
import { defaultTimetable, describeTimetable, fromLocalInput, nextCutoff, slotStarts, toLocalInput } from "./schedule";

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

describe("horaires d'une semaine", () => {
  it("découpe 18h à 20h en quatre créneaux", () => {
    expect(slotStarts(18 * 60, 20 * 60)).toEqual(["18:00", "18:30", "19:00", "19:30"]);
  });

  it("lit une saisie en heure du Bénin et refuse une date impossible", () => {
    expect(fromLocalInput("2026-12-14T12:30")?.toISOString()).toBe("2026-12-14T11:30:00.000Z");
    expect(toLocalInput(new Date("2026-12-14T11:30:00Z"))).toBe("2026-12-14T12:30");
    expect(fromLocalInput("2027-02-31T12:00")).toBeNull();
    expect(fromLocalInput("")).toBeNull();
  });

  it("écrit les textes du site", () => {
    expect(describeTimetable(defaultTimetable(new Date("2026-12-10T09:00:00Z")))).toMatchObject({
      Weekday: "Lundi", moment: "soir", closing: "lundi 12h30", cooking: "15h", from: "18h", to: "20h",
    });
    expect(
      describeTimetable({ day: "2026-12-18", closesAt: new Date("2026-12-17T19:00:00Z"), start: 12 * 60, end: 14 * 60 }),
    ).toMatchObject({ weekday: "vendredi", moment: "midi", closing: "jeudi 20h" });
  });
});
