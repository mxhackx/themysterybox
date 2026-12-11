import { box } from "@/config/box";
import { ALLERGIES, EXTRA_ALLERGENS } from "@/lib/allergies";
import { MAX_PRICE, MIN_PRICE, type Dashboard } from "@/lib/team";
import { ActionForm } from "./ActionForm";
import { ClueField } from "./ClueField";
import { saveWeek } from "./actions";
import { card, cardTitle, field, fieldLabel, note } from "./ui";

const CLUES = ["Indice 1 · visible sur l’accueil", "Indice 2 · après le paiement", "Indice 3 · 30 min avant la livraison"];

const column = "flex min-w-0 flex-col gap-4";
const block = `${card} flex flex-col gap-4`;

export function WeekForm({ week, slots, canGenerate }: Pick<Dashboard, "week" | "slots"> & { canGenerate: boolean }) {
  const common = ALLERGIES.filter((a) => a.id !== "aucune" && a.id !== "autre");
  const others = week.allergens.filter((value) => !common.some((a) => a.id === value));
  return (
    // `key` : changer de semaine remet les champs à ses valeurs.
    <ActionForm
      key={week.id}
      action={saveWeek}
      className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      bar={
        <button type="submit" className="btn min-h-11 bg-flame px-8 text-night">
          Enregistrer
        </button>
      }
    >
      <input type="hidden" name="weekId" value={week.id} />

      <div className={column}>
        <section className={block}>
          <h2 className={cardTitle}>
            Le plat <span className={`${note} font-bold`}>· visible par l’équipe seulement</span>
          </h2>
          <label className={fieldLabel}>
            Plat secret
            <input name="dish" defaultValue={week.dish} required maxLength={120} className={field} />
          </label>
          <label className={fieldLabel}>
            Description du plat
            <textarea name="description" defaultValue={week.description} rows={3} maxLength={600} placeholder="Cuisson, accompagnement, façon de servir…" className={field} />
          </label>
          <label className={fieldLabel}>
            Ingrédients
            <textarea name="ingredients" defaultValue={week.ingredients} rows={2} maxLength={600} placeholder="Poisson, tomate, piment, huile d’arachide…" className={field} />
          </label>
        </section>

        {/* `key` : les allergènes trouvés par l'IA remplacent les champs affichés. */}
        <fieldset key={week.allergens.join()} className={block}>
          <legend className="sr-only">Allergènes de la box</legend>
          <h2 aria-hidden="true" className={cardTitle}>
            Allergènes de la box
          </h2>
          <div className="flex flex-wrap gap-2">
            {common.map((a) => (
              <label key={a.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-hairline px-3 text-sm font-bold has-checked:border-flame has-checked:bg-flame/10">
                <input type="checkbox" name="allergens" value={a.id} defaultChecked={week.allergens.includes(a.id)} className="size-4 accent-flame" />
                {a.label}
              </label>
            ))}
          </div>
          <label className={fieldLabel}>
            Autres (séparés par des virgules)
            <input name="otherAllergens" defaultValue={others.join(", ")} maxLength={300} placeholder={EXTRA_ALLERGENS.slice(0, 4).join(", ")} className={field} />
          </label>
          {canGenerate && (
            <div>
              <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
                <input type="checkbox" name="allergensAi" defaultChecked={week.allergensAi} className="size-4 shrink-0 accent-flame" />
                Chercher les allergènes avec l’IA dans la description et les ingrédients
              </label>
              <p className={note}>À l’enregistrement, elle ajoute ceux qu’elle trouve et n’en retire jamais. Vérifie toujours.</p>
            </div>
          )}
        </fieldset>

        <section className={block}>
          <h2 className={cardTitle}>Indices</h2>
          {CLUES.map((title, i) => (
            <ClueField key={title} rank={i} title={title} defaultValue={week.clues[i]} canGenerate={canGenerate} className={field} />
          ))}
        </section>
      </div>

      <div className={column}>
        <fieldset className={block}>
          <legend className="sr-only">Livraison et réservations</legend>
          <h2 aria-hidden="true" className={cardTitle}>
            Livraison
          </h2>
          <label className={fieldLabel}>
            Jour de livraison
            <input name="day" type="date" defaultValue={week.deliveryDate} readOnly={week.locked} required className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={fieldLabel}>
              De
              <input name="start" type="time" step={1800} defaultValue={week.start} readOnly={week.locked} required className={field} />
            </label>
            <label className={fieldLabel}>
              Jusqu’à
              <input name="end" type="time" step={1800} defaultValue={week.end} readOnly={week.locked} required className={field} />
            </label>
          </div>
          <label className={fieldLabel}>
            Fermeture des réservations
            <input name="closesAt" type="datetime-local" defaultValue={week.closesAt} required className={field} />
          </label>
          <p className={note}>
            {week.locked
              ? "Des box sont réservées : le jour et les heures de livraison ne changent plus."
              : "Si tu changes les heures ou le stock, les places par créneau sont réparties à parts égales."}
          </p>
        </fieldset>

        <section className={block}>
          <h2 className={cardTitle}>Vente</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className={fieldLabel}>
              Prix (F CFA)
              <input name="price" type="number" min={MIN_PRICE} max={MAX_PRICE} defaultValue={week.price} required className={field} />
            </label>
            <label className={fieldLabel}>
              Box en vente
              <input name="stock" type="number" min={1} max={box.maxStock} defaultValue={week.capacity} required className={field} />
            </label>
          </div>
          <p className={note}>Prix d’une box, livraison comprise.</p>
          <fieldset>
            <legend className="mb-2 text-[13px] font-bold">Places par créneau</legend>
            <div key={slots.map((s) => s.capacity).join()} className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {slots.map((slot) => (
                <label key={slot.id} className={fieldLabel}>
                  {slot.time}
                  <input name={`slot-${slot.id}`} type="number" min={slot.held} max={box.maxStock} defaultValue={slot.capacity} required className={field} />
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      </div>
    </ActionForm>
  );
}
