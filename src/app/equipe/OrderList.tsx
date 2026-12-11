import Link from "next/link";
import { invoicePath, receiptPath } from "@/lib/receipt";
import { DELIVERED, STAGES, type Dashboard, type TeamOrder } from "@/lib/team";
import { ActionForm } from "./ActionForm";
import { deliver, moveStage } from "./actions";

const phone = (digits: string) => digits.replace(/(\d{2})(?=\d)/g, "$1 ");
const boxes = (orders: TeamOrder[]) => orders.reduce((sum, o) => sum + o.quantity, 0);

const back = "min-h-11 cursor-pointer rounded-xl px-2 text-sm font-bold text-muted underline";

function Move({ order, stage, label, className }: { order: TeamOrder; stage: number; label: string; className: string }) {
  return (
    <ActionForm action={moveStage} className="contents">
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="stage" value={stage} />
      <button type="submit" aria-label={`${label} : ${order.name}`} className={className}>
        {label}
      </button>
    </ActionForm>
  );
}

function Order({ order, time }: { order: TeamOrder; time: string }) {
  const { position, stage } = order;
  return (
    <li className="flex flex-col gap-1 rounded-2xl border border-hairline bg-night p-3">
      <p className="font-extrabold">
        {order.name} <span className="text-amber">· {order.quantity} box</span>
      </p>
      <p className="text-sm font-extrabold">{time}</p>
      <p className="text-sm break-words text-ash">{order.address}</p>
      <p className="flex flex-wrap gap-x-4 text-sm font-bold">
        <a href={`tel:+229${order.phone}`} className="inline-flex min-h-11 items-center underline">
          {phone(order.phone)}
        </a>
        {position && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${position.latitude},${position.longitude}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline">
            Voir sur la carte
          </a>
        )}
      </p>
      <p className="flex gap-4 text-sm font-bold">
        <a href={receiptPath(order.id)} target="_blank" rel="noopener" aria-label={`Reçu de ${order.name}`} className="inline-flex min-h-11 items-center underline">
          Reçu
        </a>
        <a href={invoicePath(order.id)} target="_blank" rel="noopener" aria-label={`Facture de ${order.name}`} className="inline-flex min-h-11 items-center underline">
          Facture
        </a>
      </p>
      {order.allergies.length > 0 && <p className="text-sm text-amber">Allergies : {order.allergies.join(", ")}</p>}
      {order.danger && (
        <p role="alert" className="border-l-4 border-red pl-3 text-sm font-extrabold">
          ⚠ La box contient un de ses allergènes : appelle avant de livrer.
        </p>
      )}

      {stage === DELIVERED ? (
        <p className="self-start rounded-full bg-[#dcfce7] px-3 py-1 text-sm font-extrabold text-[#166534]">Livrée ✓</p>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {stage < DELIVERED - 1 ? (
            <Move order={order} stage={stage + 1} label={STAGES[stage + 1]} className="btn min-h-11 bg-flame text-night" />
          ) : (
            <ActionForm action={deliver} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="orderId" value={order.id} />
              <input name="code" inputMode="numeric" pattern="\d{4}" maxLength={4} required aria-label={`Code de ${order.name}`} placeholder="Code" className="min-h-11 w-24 rounded-xl border border-line bg-night px-3 text-center font-extrabold tracking-widest" />
              <button type="submit" className="btn min-h-11 bg-flame text-night">
                Valider
              </button>
            </ActionForm>
          )}
          {stage > 0 && <Move order={order} stage={stage - 1} label="Retour" className={back} />}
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
      <nav aria-label="Créneaux" className="flex flex-wrap gap-2">
        {filters.map((filter) => {
          const on = filter.id === slotId;
          return (
            <Link
              key={filter.label}
              href={`/equipe?semaine=${data.week.id}${filter.id ? `&creneau=${filter.id}` : ""}`}
              scroll={false}
              aria-current={on ? "true" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-extrabold ${on ? "border-flame bg-flame text-night" : "border-hairline"}`}
            >
              {filter.label} · {filter.count}
            </Link>
          );
        })}
      </nav>
      <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STAGES.map((title, stage) => {
          const column = orders
            .filter((o) => o.stage === stage)
            .sort((a, b) => (times.get(a.slotId) ?? "").localeCompare(times.get(b.slotId) ?? ""));
          return (
            <section key={title} aria-label={title} className="flex flex-col gap-3 rounded-2xl bg-hairline/50 p-3">
              <h2 className="flex items-baseline justify-between gap-2 text-sm font-extrabold">
                {title} <span className="text-muted">{boxes(column)} box</span>
              </h2>
              <ul className="flex flex-col gap-3">
                {column.map((order) => (
                  <Order key={order.id} order={order} time={times.get(order.slotId) ?? ""} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
