import { box } from "@/config/box";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MONDAY = 1;

/** Prochaine clôture strictement après `now` (lundi, heure locale de livraison). */
export function nextCutoff(now: Date): Date {
  const offset = box.utcOffsetMinutes * MINUTE;
  // Les méthodes getUTC* de `local` donnent l'heure du lieu de livraison.
  const local = new Date(now.getTime() + offset);
  const daysAhead = (MONDAY - local.getUTCDay() + 7) % 7;
  const cutoff = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() + daysAhead,
    box.cutoff.hour,
    box.cutoff.minute,
  );
  const next = cutoff > local.getTime() ? cutoff : cutoff + 7 * DAY;
  return new Date(next - offset);
}

export type Slot = { start: string; end: string };

export function deliverySlots(): Slot[] {
  const { startHour, endHour, slotMinutes } = box.delivery;
  const format = (minutes: number) =>
    `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;

  const slots: Slot[] = [];
  for (let m = startHour * 60; m < endHour * 60; m += slotMinutes) {
    slots.push({ start: format(m), end: format(m + slotMinutes) });
  }
  return slots;
}
