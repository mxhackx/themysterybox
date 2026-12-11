// Jour de livraison, heures et fermeture : réglés par semaine dans /equipe.
// Les valeurs de `box` ne servent qu'à la toute première semaine.
import { box } from "@/config/box";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MONDAY = 1;
const OFFSET = box.utcOffsetMinutes * MINUTE;

export const CLUE3_MINUTES_BEFORE = 30;
export const MAX_SLOTS = 12;

/** `day` : « 2026-12-14 ». `start` et `end` : minutes depuis minuit, heure du lieu. */
export type Timetable = { day: string; closesAt: Date; start: number; end: number };

/** Prochain lundi à l'heure de fermeture par défaut, strictement après `now`. */
export function nextCutoff(now: Date): Date {
  // Les méthodes getUTC* de `local` donnent l'heure du lieu de livraison.
  const local = new Date(now.getTime() + OFFSET);
  const daysAhead = (MONDAY - local.getUTCDay() + 7) % 7;
  const cutoff = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() + daysAhead,
    box.cutoff.hour,
    box.cutoff.minute,
  );
  const next = cutoff > local.getTime() ? cutoff : cutoff + 7 * DAY;
  return new Date(next - OFFSET);
}

/** « 2026-12-14T12:30 », heure du lieu : le format des champs date et heure. */
export const toLocalInput = (date: Date) => new Date(date.getTime() + OFFSET).toISOString().slice(0, 16);

export function fromLocalInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(Date.parse(`${value}:00Z`) - OFFSET);
  // Refuse un 31 février, que `Date` reporterait au mois suivant.
  return Number.isNaN(date.getTime()) || toLocalInput(date) !== value ? null : date;
}

/** « 18:30 » → 1110. */
export function toMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 1110 → « 18:30 ». */
export const toTime = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** 1080 → « 18h », 1110 → « 18h30 ». */
export const hourLabel = (minutes: number) => {
  const inDay = (minutes + 24 * 60) % (24 * 60);
  return `${Math.floor(inDay / 60)}h${inDay % 60 ? pad(inDay % 60) : ""}`;
};

/** Débuts des créneaux entre deux heures. */
export function slotStarts(start: number, end: number): string[] {
  const times: string[] = [];
  for (let m = start; m < end; m += box.delivery.slotMinutes) times.push(toTime(m));
  return times;
}

const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" });
export const weekdayOf = (day: string) => weekday.format(new Date(`${day}T12:00:00Z`));

export function defaultTimetable(now: Date): Timetable {
  const closesAt = nextCutoff(now);
  const { startHour, endHour } = box.delivery;
  return { day: toLocalInput(closesAt).slice(0, 10), closesAt, start: startHour * 60, end: endHour * 60 };
}

/** Les mots que le site affiche pour une semaine. */
export function describeTimetable({ day, closesAt, start, end }: Timetable) {
  const name = weekdayOf(day);
  const closing = toLocalInput(closesAt);
  const closingMinutes = toMinutes(closing.slice(11))!;
  const sameDay = closing.slice(0, 10) === day;
  return {
    weekday: name,
    Weekday: name.charAt(0).toUpperCase() + name.slice(1),
    moment: start >= 17 * 60 ? "soir" : start >= 11 * 60 && start < 14 * 60 ? "midi" : "",
    closing: `${weekdayOf(closing.slice(0, 10))} ${hourLabel(closingMinutes)}`,
    closingTime: hourLabel(closingMinutes),
    closesSameDay: sameDay,
    cooking: hourLabel(Math.max(start - 180, sameDay ? closingMinutes : 0)),
    from: hourLabel(start),
    to: hourLabel(end),
  };
}
