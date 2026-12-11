import Link from "next/link";
import { invoicePath, receiptPath } from "@/lib/links";
import { DELIVERED, STAGES, type Dashboard, type TeamOrder } from "@/lib/team";
import { ActionForm } from "./ActionForm";
import { deliver, moveStage } from "./actions";

const phone = (digits: string) => digits.replace(/(\d{2})(?=\d)/g, "$1 ");
const boxes = (orders: TeamOrder[]) => orders.reduce((sum, o) => sum + o.quantity, 0);

const chip = "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] font-bold hover:bg-hairline";
const action = "min-h-11 cursor-pointer rounded-xl bg-flame px-3 text-sm font-extrabold text-night disabled:opacity-50";

function Move({ order, stage, label, className, children }: { order: TeamOrder; stage: number; label: string; className: string; children: React.ReactNode }) {
  return (
    <ActionForm action={moveStage} className="contents">
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="stage" value={stage} />
      <button type="submit" aria-label={`${label} : ${order.name}`} className={className}>
        {children}
      </button>
    </ActionForm>
  );
}

function Order({ order, time }: { order: TeamOrder; time: string }) {
  const { position, stage } = order;
  return (
    <li className="relative flex flex-col gap-2 rounded-xl border border-hairline bg-night p-3 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 leading-tight font-extrabold break-words">{order.name}</p>
        <p className="shrink-0 rounded-md bg-hairline px-2 py-0.5 text-[13px] font-extrabold">{time}</p>
      </div>
      <p className="text-[13px] leading-snug break-words text-ash">
        <strong className="text-amber">{order.quantity} box</strong> · {order.address}
      </p>
      {order.allergies.length > 0 && (
        <p className="w-fit rounded-md bg-amber/10 px-2 py-0.5 text-[13px] font-bold break-words text-amber">Allergies : {order.allergies.join(", ")}</p>
      )}
      {order.danger && (
        <p role="alert" className="border-l-4 border-red pl-2 text-[13px] font-extrabold">
          ⚠ La box contient un de ses allergènes : appelle avant de livrer.
        </p>
      )}

      <div className="-mx-2 -my-1 flex flex-wrap items-center">
        <a href={`tel:+229${order.phone}`} className={chip}>
          {phone(order.phone)}
        </a>
        {position && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${position.latitude},${position.longitude}`} target="_blank" rel="noreferrer" className={`${chip} underline`}>
            Carte
          </a>
        )}
        {/* Documents : utiles de temps en temps, rangés pour ne pas charger la carte. */}
        <details className="ml-auto text-right open:w-full">
          <summary aria-label={`Documents de ${order.name}`} className={`${chip} cursor-pointer list-none text-muted [&::-webkit-details-marker]:hidden`}>
            •••
          </summary>
          <div className="flex justify-end gap-1">
            <a href={receiptPath(order.id)} target="_blank" rel="noopener" aria-label={`Reçu de ${order.name}`} className={`${chip} underline`}>
              Reçu
            </a>
            <a href={invoicePath(order.id)} target="_blank" rel="noopener" aria-label={`Facture de ${order.name}`} className={`${chip} underline`}>
              Facture
            </a>
          </div>
        </details>
      </div>

      {stage === DELIVERED ? (
        <p className="w-fit rounded-full bg-[#dcfce7] px-3 py-1 text-[13px] font-extrabold text-[#166534]">Livrée ✓</p>
      ) : (
        <div className="flex items-start gap-2">
          {stage > 0 && (
            <Move order={order} stage={stage - 1} label="Retour" className="min-h-11 w-11 shrink-0 cursor-pointer rounded-xl border border-hairline font-extrabold text-muted">
              ←
            </Move>
          )}
          <div className="min-w-0 flex-1">
            {stage < DELIVERED - 1 ? (
              <Move order={order} stage={stage + 1} label={STAGES[stage + 1]} className={`${action} w-full`}>
                {STAGES[stage + 1]} →
              </Move>
            ) : (
              <ActionForm action={deliver} className="flex flex-wrap gap-2">
                <input type="hidden" name="orderId" value={order.id} />
                <input name="code" inputMode="numeric" pattern="\d{4}" maxLength={4} required aria-label={`Code de ${order.name}`} placeholder="Code" className="min-h-11 w-0 min-w-16 flex-1 rounded-xl border border-line bg-night px-2 text-center font-extrabold tracking-widest" />
                <button type="submit" className={action}>
                  Valider
                </button>
              </ActionForm>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** Suivi des commandes payées, une colonne par étape. `slotId` absent : toutes les heures. */
export function OrderList({ data, slotId }: { data: Dashboard; slotId: number | undefined }) {
  const orders = slotId ? data.orders.filter((o) => o.slotId === slotId) : data.orders;
  const times = new Map(data.slots.map((slot) => [slot.id, slot.time]));
  const filters = [
    { id: undefined, label: "Toutes", count: boxes(data.orders) },
    ...data.slots.map((slot) => ({ id: slot.id, label: slot.time, count: boxes(data.orders.filter((o) => o.slotId === slot.id)) })),
  ];

  return (
    <>
      <nav aria-label="Créneaux" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-hairline bg-night p-1">
        {filters.map((filter) => {
          const on = filter.id === slotId;
          return (
            <Link
              key={filter.label}
              href={`/equipe?semaine=${data.week.id}${filter.id ? `&creneau=${filter.id}` : ""}`}
              scroll={false}
              aria-current={on ? "true" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-extrabold ${on ? "bg-flame text-night" : "hover:bg-hairline"}`}
            >
              {filter.label}
              <span className={on ? "opacity-80" : "text-muted"}>{filter.count}</span>
            </Link>
          );
        })}
      </nav>
      {/* Les colonnes se font défiler de côté sur téléphone ; sur grand écran, chacune défile seule. */}
      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0 xl:grid xl:h-[calc(100dvh-17rem)] xl:min-h-96 xl:grid-cols-4 xl:overflow-visible xl:pb-0">
        {STAGES.map((title, stage) => {
          const column = orders
            .filter((o) => o.stage === stage)
            .sort((a, b) => (times.get(a.slotId) ?? "").localeCompare(times.get(b.slotId) ?? ""));
          return (
            <section key={title} aria-label={title} className="flex w-[82%] shrink-0 snap-start flex-col rounded-2xl bg-hairline/60 sm:w-72 xl:min-h-0 xl:w-auto">
              <h2 className="flex items-baseline justify-between gap-2 px-3 py-3 text-sm font-extrabold">
                {title} <span className="rounded-full bg-night px-2 text-[13px] text-muted">{boxes(column)}</span>
              </h2>
              <ul className="flex flex-col gap-2 px-2 pb-2 xl:min-h-0 xl:overflow-y-auto">
                {column.map((order) => (
                  <Order key={order.id} order={order} time={times.get(order.slotId) ?? ""} />
                ))}
                {column.length === 0 && <li className="px-1 pb-2 text-[13px] text-muted">Rien ici.</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
