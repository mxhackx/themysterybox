import Link from "next/link";
import type { Dashboard, TeamOrder } from "@/lib/team";
import { ActionForm } from "./ActionForm";
import { deliver } from "./actions";

const phone = (digits: string) => digits.replace(/(\d{2})(?=\d)/g, "$1 ");

function Order({ order }: { order: TeamOrder }) {
  const { position } = order;
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 border-t border-hairline pt-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-extrabold">
          {order.name} <span className="text-amber">· {order.quantity} box</span>
        </p>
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
        {order.allergies.length > 0 && <p className="text-sm text-amber">Allergies : {order.allergies.join(", ")}</p>}
        {order.danger && (
          <p role="alert" className="mt-1 border-l-4 border-red pl-3 text-sm font-extrabold">
            ⚠ La box contient un de ses allergènes : appelle avant de livrer.
          </p>
        )}
      </div>
      {order.delivered ? (
        <p className="rounded-full bg-[#dcfce7] px-4 py-2 text-sm font-extrabold text-[#166534]">Livrée ✓</p>
      ) : (
        <ActionForm action={deliver} className="flex max-w-56 flex-wrap items-center gap-2">
          <input type="hidden" name="orderId" value={order.id} />
          <input name="code" inputMode="numeric" pattern="\d{4}" maxLength={4} required aria-label={`Code de ${order.name}`} placeholder="Code" className="min-h-11 w-24 rounded-xl border border-line bg-night px-3 text-center font-extrabold tracking-widest" />
          <button type="submit" className="btn min-h-11 bg-flame text-night">
            Valider
          </button>
        </ActionForm>
      )}
    </li>
  );
}

export function OrderList({ data, slotId }: { data: Dashboard; slotId: number }) {
  const orders = data.orders.filter((o) => o.slotId === slotId);
  return (
    <>
      <nav aria-label="Créneaux" className="flex flex-wrap gap-2">
        {data.slots.map((slot) => {
          const on = slot.id === slotId;
          return (
            <Link
              key={slot.id}
              href={`/equipe?semaine=${data.week.id}&creneau=${slot.id}`}
              scroll={false}
              aria-current={on ? "true" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-extrabold ${on ? "border-flame bg-flame text-night" : "border-hairline"}`}
            >
              {slot.time} · {data.orders.filter((o) => o.slotId === slot.id).reduce((sum, o) => sum + o.quantity, 0)}
            </Link>
          );
        })}
      </nav>
      {orders.length === 0 ? (
        <p className="text-ash">Aucune commande payée sur ce créneau.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {orders.map((order) => (
            <Order key={order.id} order={order} />
          ))}
        </ul>
      )}
    </>
  );
}
