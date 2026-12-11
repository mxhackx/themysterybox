// Éléments communs aux listes de l'équipe : chiffres, recherche, contacts.
import Link from "next/link";
import { card, field } from "./ui";

export const phone = (digits: string) => digits.replace(/(\d{2})(?=\d)/g, "$1 ");

/** Recherche sans tenir compte des accents ni des majuscules. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
export const matches = (query: string, ...values: string[]) => {
  const wanted = plain(query.trim());
  return !wanted || values.some((value) => plain(value).includes(wanted));
};

export const href = (params: Record<string, string | number | undefined>) => {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(name, String(value));
  }
  return `/equipe?${query}`;
};

const TONES = { red: "bg-red", flame: "bg-flame", violet: "bg-violet", azure: "bg-azure" };

export function Stats({ items }: { items: { label: string; value: string; hint: string; tone: keyof typeof TONES }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className={`${card} relative min-w-0 overflow-hidden max-md:p-3`}>
          <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${TONES[item.tone]}`} />
          <dt className="text-[13px] font-bold text-muted">{item.label}</dt>
          <dd className="text-xl font-extrabold break-words tabular-nums md:text-2xl">{item.value}</dd>
          <dd className="text-[13px] text-muted">{item.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Formulaire en GET : la recherche tient dans l'adresse, sans script. */
export function Search({ query, keep, label }: { query: string; keep: Record<string, string | number | undefined>; label: string }) {
  return (
    <form action="/equipe" role="search" className="flex min-w-0 flex-1 gap-2 sm:max-w-sm">
      {Object.entries(keep).map(([name, value]) => value !== undefined && <input key={name} type="hidden" name={name} value={value} />)}
      <input type="search" name="q" defaultValue={query} key={query} aria-label={label} placeholder={label} maxLength={80} className={`${field} min-w-0 rounded-full px-4`} />
      <button type="submit" className="min-h-11 shrink-0 cursor-pointer rounded-full border border-line bg-night px-4 text-sm font-extrabold">
        Chercher
      </button>
    </form>
  );
}

export function Segmented({ label, items }: { label: string; items: { label: string; href: string; on: boolean; count?: number }[] }) {
  return (
    <nav aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-hairline bg-night p-1">
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          scroll={false}
          aria-current={item.on ? "true" : undefined}
          className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-extrabold ${item.on ? "bg-flame text-night" : "hover:bg-hairline"}`}
        >
          {item.label}
          {item.count !== undefined && <span className={item.on ? "" : "text-muted"}>{item.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

const online = "inline-flex min-h-8 items-center font-bold text-azure underline decoration-dotted underline-offset-4";

export function ContactLinks({ name, number, address, position }: { name: string; number: string; address: string; position?: { latitude: number; longitude: number } | null }) {
  const place = position ? `${position.latitude},${position.longitude}` : `${address}, Cotonou`;
  return (
    <span className="flex items-center gap-x-3 text-[13px] whitespace-nowrap">
      <a href={`https://wa.me/229${number}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${name}`} className={online}>
        WhatsApp
      </a>
      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`} target="_blank" rel="noreferrer" aria-label={`Carte de ${name}`} className={online}>
        Google Maps
      </a>
    </span>
  );
}

export const th = "px-3 py-3 text-left text-[13px] font-bold whitespace-nowrap text-muted";
export const td = "px-3 py-2 align-middle text-sm";

export function Table({ caption, head, children }: { caption: string; head: string[]; children: React.ReactNode }) {
  return (
    // `relative` : les éléments masqués restent dans la zone qui défile.
    <div className="relative overflow-x-auto rounded-2xl border border-hairline bg-night">
      <table className="w-full min-w-3xl border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-hairline">
          <tr>
            {head.map((title) => (
              <th key={title} scope="col" className={th}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-hairline [&>tr:last-child]:border-0 [&>tr:hover]:bg-dusk">{children}</tbody>
      </table>
    </div>
  );
}
