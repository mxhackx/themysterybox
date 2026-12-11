import { box } from "@/config/box";
import { ALLERGIES, EXTRA_ALLERGENS } from "@/lib/allergies";
import { MAX_PRICE, MIN_PRICE, type Dashboard } from "@/lib/team";
import { ActionForm } from "./ActionForm";
import { ClueField } from "./ClueField";
import { saveWeek } from "./actions";

const input = "min-h-11 w-full rounded-xl border border-line bg-night px-3 py-2";
const label = "flex flex-col gap-1.5 text-[13px] font-bold";

const CLUES = ["Indice 1 · visible sur l’accueil", "Indice 2 · après le paiement", "Indice 3 · 30 min avant la livraison"];

export function WeekForm({ week, slots, canGenerate }: Pick<Dashboard, "week" | "slots"> & { canGenerate: boolean }) {
  const common = ALLERGIES.filter((a) => a.id !== "aucune" && a.id !== "autre");
  const others = week.allergens.filter((value) => !common.some((a) => a.id === value));
  return (
    // `key` : changer de semaine remet les champs à ses valeurs.
    <ActionForm key={week.id} action={saveWeek} className="flex flex-col gap-4">
      <input type="hidden" name="weekId" value={week.id} />
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="sr-only">Livraison et réservations</legend>
        <label className={label}>
          Jour de livraison
          <input name="day" type="date" defaultValue={week.deliveryDate} readOnly={week.locked} required className={input} />
        </label>
        <label className={label}>
          Fermeture des réservations
          <input name="closesAt" type="datetime-local" defaultValue={week.closesAt} required className={input} />
        </label>
        <label className={label}>
          Livraison à partir de
          <input name="start" type="time" step={1800} defaultValue={week.start} readOnly={week.locked} required className={input} />
        </label>
        <label className={label}>
          Livraison jusqu’à
          <input name="end" type="time" step={1800} defaultValue={week.end} readOnly={week.locked} required className={input} />
        </label>
        <p className="col-span-2 text-[13px] text-muted">
          {week.locked
            ? "Des box sont réservées : le jour et les heures de livraison ne changent plus."
            : "Si tu changes les heures ou le stock, les places par créneau sont réparties à parts égales."}
        </p>
      </fieldset>
      <label className={label}>
        Plat secret (équipe seulement)
        <input name="dish" defaultValue={week.dish} required maxLength={120} className={input} />
      </label>
      <label className={label}>
        Description du plat (équipe seulement)
        <textarea name="description" defaultValue={week.description} rows={4} maxLength={600} placeholder="Cuisson, accompagnement, façon de servir…" className={input} />
      </label>
      <label className={label}>
        Ingrédients (équipe seulement)
        <textarea name="ingredients" defaultValue={week.ingredients} rows={3} maxLength={600} placeholder="Poisson, tomate, piment, huile d’arachide…" className={input} />
      </label>
      {CLUES.map((title, i) => (
        <ClueField key={title} rank={i} title={title} defaultValue={week.clues[i]} canGenerate={canGenerate} className={input} />
      ))}

      {/* `key` : les allergènes trouvés par l'IA remplacent les champs affichés. */}
      <fieldset key={week.allergens.join()} className="flex flex-col gap-2">
        <legend className="text-[13px] font-bold">Allergènes de la box</legend>
        <div className="flex flex-wrap gap-x-5">
          {common.map((a) => (
            <label key={a.id} className="flex min-h-11 items-center gap-2 font-bold">
              <input type="checkbox" name="allergens" value={a.id} defaultChecked={week.allergens.includes(a.id)} className="size-5 accent-flame" />
              {a.label}
            </label>
          ))}
        </div>
        <label className={label}>
          Autres (séparés par des virgules)
          <input name="otherAllergens" defaultValue={others.join(", ")} maxLength={300} placeholder={EXTRA_ALLERGENS.slice(0, 4).join(", ")} className={input} />
        </label>
        {canGenerate && (
          <>
            <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
              <input type="checkbox" name="allergensAi" defaultChecked={week.allergensAi} className="size-5 shrink-0 accent-flame" />
              Chercher les allergènes avec l’IA dans la description et les ingrédients
            </label>
            <p className="text-[13px] text-muted">À l’enregistrement, elle ajoute ceux qu’elle trouve et n’en retire jamais. Vérifie toujours.</p>
          </>
        )}
      </fieldset>

      <label className={label}>
        Prix d’une box (F CFA, livraison comprise)
        <input name="price" type="number" min={MIN_PRICE} max={MAX_PRICE} defaultValue={week.price} required className={input} />
      </label>
      <label className={label}>
        Nombre de box en vente
        <input name="stock" type="number" min={1} max={box.maxStock} defaultValue={week.capacity} required className={input} />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-bold">Places par créneau</legend>
        <div key={slots.map((s) => s.capacity).join()} className="grid grid-cols-4 gap-2">
          {slots.map((slot) => (
            <label key={slot.id} className={label}>
              {slot.time}
              <input name={`slot-${slot.id}`} type="number" min={slot.held} max={box.maxStock} defaultValue={slot.capacity} required className={input} />
            </label>
          ))}
        </div>
      </fieldset>

      <button type="submit" className="btn min-h-13 bg-flame text-night">
        Enregistrer
      </button>
    </ActionForm>
  );
}
