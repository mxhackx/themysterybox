import type { SlotAvailability } from "@/lib/orders";

type Props = {
  day: string;
  slots: SlotAvailability[];
  selected: number | null;
  quantity: number;
  onSelect: (id: number) => void;
};

export function SlotStep({ day, slots, selected, quantity, onSelect }: Props) {
  return (
    <>
      <h2 className="text-[15px] font-extrabold first-letter:uppercase">{day}</h2>
      <div role="group" aria-label="Heure de livraison">
        {slots.map((slot) => {
          const full = slot.remaining < quantity;
          const on = slot.id === selected && !full;
          return (
            <button
              key={slot.id}
              type="button"
              disabled={full}
              aria-pressed={on}
              onClick={() => onSelect(slot.id)}
              className={`flex min-h-14 w-full items-baseline justify-between px-0.5 pt-2 pb-1.5 ${
                on
                  ? "border-b-[3px] border-flame text-flame"
                  : `border-b-[1.5px] border-line ${full ? "text-muted" : "cursor-pointer"}`
              }`}
            >
              <span className={`text-[26px] font-extrabold ${full ? "line-through" : ""}`}>{slot.time}</span>
              <span className="text-sm font-bold">
                {slot.remaining === 0 ? "Complet" : `${slot.remaining} place${slot.remaining > 1 ? "s" : ""}`}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
