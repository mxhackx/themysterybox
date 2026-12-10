/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { fieldErrors, OPERATORS, type Details, type FieldName, type Operator } from "@/lib/order-input";
import { Field } from "./Field";
import { hint } from "./ui";

/* Logos des opérateurs, sur leur couleur de marque. */
const LOGOS: Record<Operator, { src: string; tone: string }> = {
  MTN: { src: "/operators/mtn.svg", tone: "bg-[#ffcb05]" },
  Moov: { src: "/operators/moov.png", tone: "bg-[#0b2a5b]" },
  Celtiis: { src: "/operators/celtiis.svg", tone: "bg-white" },
};

type Props = {
  details: Details;
  /** Client connecté : un récapitulatif remplace la saisie. */
  known: Details | null;
  /** Vrai après une tentative de paiement : toutes les erreurs s'affichent. */
  showAll: boolean;
  onChange: (patch: Partial<Details>) => void;
};

/** 0197000042 → 01 97 00 00 42 */
const spaced = (phone: string) => phone.replace(/\d{2}(?=\d)/g, "$& ");

export function DetailsStep({ details, known, showAll, onChange }: Props) {
  const [left, setLeft] = useState<Partial<Record<FieldName, boolean>>>({});
  const [location, setLocation] = useState<"idle" | "searching" | "denied">("idle");
  const errors = fieldErrors(details);
  const otherNumber = details.payPhone !== null;
  // Décidé à l'ouverture : un champ ne disparaît pas pendant qu'on le remplit.
  const [newNumber, setNewNumber] = useState(() => Boolean(known) && details.payPhone !== known!.payPhone);
  const [newAddress, setNewAddress] = useState(() => !known || !details.address || details.address !== known.address);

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

  const operators = (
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
              className={`flex size-17 items-center justify-center overflow-hidden rounded-full peer-checked:ring-4 peer-checked:ring-cream peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-flame ${LOGOS[operator.id].tone}`}
            >
              <img src={LOGOS[operator.id].src} alt="" width={52} height={48} className="h-12 w-13 object-contain" />
            </span>
            <span className="text-xs font-bold">{operator.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  const delivery = (
    <>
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
    </>
  );
  const confirmation = <p className={hint}>Tu recevras une demande de validation sur ton téléphone.</p>;

  if (known) {
    const row = "flex items-center justify-between gap-3 border-b border-line pb-3";
    const label = "block text-[13px] font-bold text-ash";
    return (
      <>
        <p className="text-sm leading-relaxed">
          <strong className="block text-base">
            {known.firstName} {known.lastName}
          </strong>
          {known.email}
        </p>

        <div className={row}>
          <p className="font-extrabold">
            <span className={label}>Numéro à débiter</span>
            {newNumber ? "Nouveau numéro" : `+229 ${spaced(details.payPhone ?? details.phone)}`}
            {!newNumber && (
              <span className="block text-sm font-bold">{OPERATORS.find((o) => o.id === details.operator)!.label}</span>
            )}
          </p>
          <button
            type="button"
            aria-expanded={newNumber}
            onClick={() => {
              setNewNumber(!newNumber);
              onChange(newNumber ? { payPhone: known.payPhone, operator: known.operator } : { payPhone: "" });
              setLeft((seen) => ({ ...seen, payPhone: false }));
            }}
            className="min-h-11 shrink-0 cursor-pointer text-[13px] font-bold underline"
          >
            {newNumber ? "Garder l’ancien" : "Changer le numéro"}
          </button>
        </div>
        {newNumber && (
          <>
            {operators}
            <Field {...field("payPhone")} label="Numéro à débiter" type="tel" inputMode="tel" autoComplete="off" prefix="+229" placeholder="01 00 00 00 00" />
          </>
        )}

        {newAddress ? (
          delivery
        ) : (
          <div className={row}>
            <p className="min-w-0 font-extrabold break-words">
              <span className={label}>Livraison</span>
              {details.address}
              {details.position && " · position GPS"}
            </p>
            <button
              type="button"
              onClick={() => {
                setNewAddress(true);
                // L'ancienne position ne vaut pas pour une nouvelle adresse.
                onChange({ position: null });
              }}
              className="min-h-11 shrink-0 cursor-pointer text-[13px] font-bold underline"
            >
              Changer l’adresse
            </button>
          </div>
        )}
        {confirmation}
      </>
    );
  }

  return (
    <>
      {operators}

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

      {delivery}
      {confirmation}
    </>
  );
}
