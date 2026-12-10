import { useState } from "react";
import { fieldErrors, OPERATORS, type Details, type FieldName } from "@/lib/order-input";
import { Field } from "./Field";
import { hint } from "./ui";

type Props = {
  details: Details;
  /** Vrai après une tentative de paiement : toutes les erreurs s'affichent. */
  showAll: boolean;
  onChange: (patch: Partial<Details>) => void;
};

export function DetailsStep({ details, showAll, onChange }: Props) {
  const [left, setLeft] = useState<Partial<Record<FieldName, boolean>>>({});
  const [location, setLocation] = useState<"idle" | "searching" | "denied">("idle");
  const errors = fieldErrors(details);
  const otherNumber = details.payPhone !== null;

  const field = (name: FieldName) => ({
    id: name,
    name,
    value: details[name] ?? "",
    error: showAll || left[name] ? errors[name] : "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ [name]: e.target.value }),
    // On ne reproche rien à un champ simplement traversé.
    onBlur: () => details[name] && setLeft((seen) => ({ ...seen, [name]: true })),
  });

  function locate() {
    if (details.position) return onChange({ position: null });
    if (!navigator.geolocation) return setLocation("denied");
    setLocation("searching");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation("idle");
        onChange({ position: { latitude: coords.latitude, longitude: coords.longitude } });
      },
      () => setLocation("denied"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <>
      <fieldset>
        <legend className="sr-only">Opérateur mobile money</legend>
        <div className="flex justify-between">
          {OPERATORS.map((operator) => (
            <label key={operator.id} className="flex cursor-pointer flex-col items-center gap-2">
              <input
                type="radio"
                name="operateur"
                className="peer sr-only"
                checked={details.operator === operator.id}
                onChange={() => onChange({ operator: operator.id })}
              />
              <span
                aria-hidden="true"
                className="flex size-17 items-center justify-center rounded-full border-[1.5px] border-line bg-panel text-[13px] font-extrabold text-muted peer-checked:border-[3px] peer-checked:border-flame peer-checked:text-cream peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-flame"
              >
                {operator.id}
              </span>
              <span className="text-xs font-bold">{operator.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-5">
        <Field {...field("firstName")} label="Prénom" autoComplete="given-name" maxLength={60} />
        <Field {...field("lastName")} label="Nom" autoComplete="family-name" maxLength={60} />
      </div>
      <Field {...field("email")} label="E-mail (pour ton reçu)" type="email" autoComplete="email" placeholder="toi@exemple.com" />
      <Field {...field("phone")} label="Téléphone mobile money" type="tel" inputMode="tel" autoComplete="tel-national" prefix="+229" placeholder="01 00 00 00 00" />

      <button
        type="button"
        aria-expanded={otherNumber}
        onClick={() => {
          onChange({ payPhone: otherNumber ? null : "" });
          setLeft((seen) => ({ ...seen, payPhone: false }));
        }}
        className="min-h-11 cursor-pointer self-start text-left text-[13px] font-bold underline"
      >
        {otherNumber ? "Payer avec mon numéro de contact" : "Payer avec un autre numéro"}
      </button>
      {otherNumber && (
        <Field {...field("payPhone")} label="Numéro à débiter" type="tel" inputMode="tel" autoComplete="off" prefix="+229" placeholder="01 00 00 00 00" />
      )}

      <Field {...field("address")} label="Où te livrer ?" autoComplete="street-address" placeholder="Quartier, rue ou repère" maxLength={200} />
      <button
        type="button"
        aria-pressed={Boolean(details.position)}
        disabled={location === "searching"}
        onClick={locate}
        className={`min-h-12 cursor-pointer self-start rounded-full border-[1.5px] px-4 text-sm font-extrabold ${details.position ? "border-flame bg-flame text-night" : "border-line"}`}
      >
        {details.position
          ? "Position ajoutée ✓"
          : location === "searching"
            ? "Recherche…"
            : "Ajouter ma position (facultatif)"}
      </button>
      <p className={hint} aria-live="polite">
        {location === "denied"
          ? "⚠ Position indisponible. Ton adresse écrite suffit."
          : "Ta position est facultative : elle aide le livreur, elle ne remplace pas ton adresse écrite."}
      </p>
      <p className={hint}>Tu recevras une demande de validation sur ton téléphone.</p>
    </>
  );
}
