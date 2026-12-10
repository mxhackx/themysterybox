import { box } from "@/config/box";
import { ALLERGIES } from "@/lib/allergies";
import type { Dashboard } from "@/lib/team";
import { ActionForm } from "./ActionForm";
import { saveWeek } from "./actions";

const input = "min-h-11 w-full rounded-xl border border-line bg-night px-3 py-2";
const label = "flex flex-col gap-1.5 text-[13px] font-bold";

const CLUES = ["Indice 1 · visible sur l’accueil", "Indice 2 · après le paiement", "Indice 3 · samedi à 12h"];

export function WeekForm({ week, slots }: Pick<Dashboard, "week" | "slots">) {
  return (
    // `key` : changer de semaine remet les champs à ses valeurs.
    <ActionForm key={week.id} action={saveWeek} className="flex flex-col gap-4">
      <input type="hidden" name="weekId" value={week.id} />
      <label className={label}>
        Plat secret (équipe seulement)
        <input name="dish" defaultValue={week.dish} required maxLength={120} className={input} />
      </label>
      {CLUES.map((title, i) => (
        <label key={title} className={label}>
          {title}
          <textarea name={`clue${i + 1}`} defaultValue={week.clues[i]} rows={2} maxLength={160} className={input} />
        </label>
      ))}

      <fieldset>
        <legend className="text-[13px] font-bold">Allergènes de la box</legend>
        <div className="flex flex-wrap gap-x-5">
          {ALLERGIES.filter((a) => a.id !== "aucune" && a.id !== "autre").map((a) => (
            <label key={a.id} className="flex min-h-11 items-center gap-2 font-bold">
              <input type="checkbox" name="allergens" value={a.id} defaultChecked={week.allergens.includes(a.id)} className="size-5 accent-flame" />
              {a.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className={label}>
        Stock de la semaine ({box.weeklyStock} au plus)
        <input name="capacity" type="number" min={1} max={box.weeklyStock} defaultValue={week.capacity} required className={input} />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-bold">Places par créneau</legend>
        <div className="grid grid-cols-4 gap-2">
          {slots.map((slot) => (
            <label key={slot.id} className={label}>
              {slot.time}
              <input name={`slot-${slot.id}`} type="number" min={slot.held} max={box.weeklyStock} defaultValue={slot.capacity} required className={input} />
            </label>
          ))}
        </div>
      </fieldset>

      <button type="submit" className="min-h-12 cursor-pointer rounded-full bg-flame font-extrabold text-night disabled:bg-off disabled:text-muted">
        Enregistrer
      </button>
    </ActionForm>
  );
}
