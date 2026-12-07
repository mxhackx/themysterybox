import { box } from "@/config/box";
import { deliverySlots } from "@/lib/schedule";

const price = new Intl.NumberFormat("fr-FR").format(box.priceXof);

const steps = [
  { when: "Avant lundi", what: "Tu lis les trois indices et tu commandes." },
  { when: "Lundi 12h30", what: "Les commandes ferment." },
  { when: "Lundi après-midi", what: `${box.chef} cuisine.` },
  { when: "Lundi soir", what: "Ta box arrive chaude, sur le créneau choisi." },
];

export default function Home() {
  const slots = deliverySlots();

  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-16 sm:py-24">
        <h1 className="font-display text-5xl leading-tight text-balance sm:text-7xl">
          La box mystère du chef
        </h1>
        <p className="mt-6 max-w-md text-lg text-ash">
          Un seul plat par semaine. Tu ne sais pas lequel. Tu sais toujours ce qu’il contient :
          les allergènes sont indiqués avant le paiement.
        </p>
        <p className="mt-8 text-xl font-bold">
          {price} F CFA, livraison comprise à {box.city}.
        </p>
        <p className="mt-2 text-ember">Les commandes en ligne ouvrent bientôt.</p>

        <section aria-labelledby="deroule" className="mt-20">
          <h2 id="deroule" className="text-2xl font-extrabold">
            Comment ça marche
          </h2>
          <ol className="mt-6 divide-y divide-line border-y border-line">
            {steps.map((step) => (
              <li key={step.when} className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr]">
                <span className="font-bold">{step.when}</span>
                <span className="text-ash">{step.what}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="creneaux" className="mt-16">
          <h2 id="creneaux" className="text-2xl font-extrabold">
            Créneaux de livraison
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {slots.map((slot) => (
              <li key={slot.start} className="rounded-lg border border-line bg-coal p-4 text-center">
                {slot.start} à {slot.end}
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="border-t border-line px-5 py-8 text-center text-sm text-ash">
        {box.name}, {box.city}.
      </footer>
    </>
  );
}
