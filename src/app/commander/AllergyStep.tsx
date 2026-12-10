import { useState } from "react";
import { ALLERGIES, conflicts, toggleAllergy, type AllergyId } from "@/lib/allergies";
import { Field } from "./Field";
import { hint } from "./ui";

type Props = {
  selected: AllergyId[];
  other: string;
  boxAllergens: string[];
  onChange: (patch: { allergies?: AllergyId[]; otherAllergy?: string }) => void;
};

const names = new Intl.ListFormat("fr-FR", { type: "conjunction" });

export function AllergyStep({ selected, other, boxAllergens, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const label = (id: string) => ALLERGIES.find((a) => a.id === id)?.label ?? id;
  const summary = selected
    .map((id) => (id === "autre" && other.trim() ? `Autre : ${other.trim()}` : label(id)))
    .join(", ");

  return (
    <>
      <p className={hint}>
        Cette semaine, la box contient{" "}
        <strong className="text-cream">
          {names.format(boxAllergens.map((a) => label(a).toLowerCase())) || "aucun allergène déclaré"}
        </strong>
        .
      </p>

      <div>
        <p id="allergies-titre" className="text-[13px] font-bold">
          Tes allergies
        </p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="allergies"
          aria-describedby="allergies-titre"
          onClick={() => setOpen(!open)}
          className={`flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 py-2 text-left text-[17px] font-medium ${open ? "border-b-[3px] border-flame" : "border-b-[1.5px] border-line"}`}
        >
          <span className={selected.length ? "" : "text-muted"}>{summary || "Choisir…"}</span>
          <span aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>
            ▾
          </span>
        </button>
        <fieldset id="allergies" hidden={!open} className="border-b border-line py-1">
          <legend className="sr-only">Allergies</legend>
          <div className="grid grid-cols-2 gap-x-4">
            {ALLERGIES.map((allergy) => (
              <label key={allergy.id} className="flex min-h-11 cursor-pointer items-center gap-3 font-bold">
                <input
                  type="checkbox"
                  checked={selected.includes(allergy.id)}
                  onChange={() => {
                    onChange({ allergies: toggleAllergy(selected, allergy.id) });
                    if (allergy.id === "aucune" && !selected.includes("aucune")) setOpen(false);
                  }}
                  className="size-5 accent-flame"
                />
                {allergy.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {selected.includes("autre") && (
        <div>
          <Field
            id="autre"
            label="Laquelle ?"
            placeholder="Ex. kiwi, sésame…"
            autoComplete="off"
            maxLength={100}
            value={other}
            onChange={(e) => onChange({ otherAllergy: e.target.value })}
          />
          <p className={hint}>La cheffe le verra avec ta commande.</p>
        </div>
      )}

      {conflicts(selected, other, boxAllergens).length > 0 && (
        <p role="alert" className="border-l-4 border-flame bg-panel px-4 py-3 leading-relaxed">
          <strong>⚠ Pas cette semaine.</strong> La box contient cet allergène.
        </p>
      )}
    </>
  );
}
