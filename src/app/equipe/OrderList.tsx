import { formatPrice } from "@/lib/format";
import { invoicePath, receiptPath } from "@/lib/links";
import { DELIVERED, STAGES, type Dashboard, type TeamOrder } from "@/lib/team";
import { ActionForm } from "./ActionForm";
import { deliver, moveStage } from "./actions";
import { ContactLinks, href, matches, phone, Search, Segmented, Table, td } from "./crm";

// Une couleur par étape, toujours doublée du nom.
const STAGE_DOT = ["bg-red", "bg-violet", "bg-azure", "bg-[#15803d]"];

function StageBadge({ stage }: { stage: number }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-hairline bg-night px-3 py-1 text-[13px] font-extrabold whitespace-nowrap">
      <span aria-hidden="true" className={`size-2 rounded-full ${STAGE_DOT[stage]}`} />
      {STAGES[stage]}
    </span>
  );
}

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

function Actions({ order }: { order: TeamOrder }) {
  const { stage } = order;
  return (
    <>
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
    </>
  );
}

function Order({ order, time }: { order: TeamOrder; time: string }) {
  const { position } = order;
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

      <Actions order={order} />
    </li>
  );
}

type Props = { data: Dashboard; slotId: number | undefined; query: string; table: boolean };

/** Suivi des commandes payées : une colonne par étape, ou un tableau. */
export function OrderList({ data, slotId, query, table }: Props) {
  const times = new Map(data.slots.map((slot) => [slot.id, slot.time]));
  const orders = data.orders
    .filter((o) => (!slotId || o.slotId === slotId) && matches(query, o.name, o.phone, o.address))
    .sort((a, b) => (times.get(a.slotId) ?? "").localeCompare(times.get(b.slotId) ?? ""));
  const params = { semaine: data.week.id, creneau: slotId, affichage: table ? "tableau" : undefined, q: query };
  const filters = [
    { id: undefined, label: "Toutes", count: boxes(data.orders) },
    ...data.slots.map((slot) => ({ id: slot.id, label: slot.time, count: boxes(data.orders.filter((o) => o.slotId === slot.id)) })),
  ];

  return (
    <>
      <Segmented
        label="Créneaux"
        items={filters.map((f) => ({ label: f.label, count: f.count, on: f.id === slotId, href: href({ ...params, creneau: f.id }) }))}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Search query={query} keep={{ semaine: data.week.id, creneau: slotId, affichage: params.affichage }} label="Rechercher un client" />
        <Segmented
          label="Affichage"
          items={[
            { label: "Colonnes", on: !table, href: href({ ...params, affichage: undefined }) },
            { label: "Tableau", on: table, href: href({ ...params, affichage: "tableau" }) },
          ]}
        />
      </div>

      {table ? (
        <Table caption="Commandes" head={["Client", "Heure", "Box", "Téléphone", "Contacts en ligne", "Montant", "Étape", "Action"]}>
          {orders.map((order) => (
            <tr key={order.id}>
              <td className={`${td} max-w-64`}>
                <span className="block font-extrabold">{order.name}</span>
                <span className="block text-[13px] break-words text-muted">{order.address}</span>
                {order.allergies.length > 0 && <span className="block text-[13px] font-bold text-amber">Allergies : {order.allergies.join(", ")}</span>}
                {order.danger && <span role="alert" className="block text-[13px] font-extrabold text-red">⚠ Allergène dans la box : appelle.</span>}
              </td>
              <td className={`${td} font-bold`}>{times.get(order.slotId)}</td>
              <td className={`${td} tabular-nums`}>{order.quantity}</td>
              <td className={`${td} whitespace-nowrap tabular-nums`}>
                <a href={`tel:+229${order.phone}`} className="inline-flex min-h-11 items-center hover:underline">
                  {phone(order.phone)}
                </a>
              </td>
              <td className={td}>
                <ContactLinks name={order.name} number={order.phone} address={order.address} position={order.position} />
                <span className="flex gap-x-3 text-[13px]">
                  <a href={receiptPath(order.id)} target="_blank" rel="noopener" aria-label={`Reçu de ${order.name}`} className="inline-flex min-h-8 items-center underline">
                    Reçu
                  </a>
                  <a href={invoicePath(order.id)} target="_blank" rel="noopener" aria-label={`Facture de ${order.name}`} className="inline-flex min-h-8 items-center underline">
                    Facture
                  </a>
                </span>
              </td>
              <td className={`${td} font-extrabold whitespace-nowrap tabular-nums`}>{formatPrice(order.amount)}</td>
              <td className={td}>
                <StageBadge stage={order.stage} />
              </td>
              <td className={`${td} relative w-64 min-w-64`}>{order.stage < DELIVERED && <Actions order={order} />}</td>
            </tr>
          ))}
        </Table>
      ) : (
        // Les colonnes se font défiler de côté sur téléphone ; sur grand écran, chacune défile seule.
        <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0 xl:grid xl:h-[calc(100dvh-20rem)] xl:min-h-96 xl:grid-cols-4 xl:overflow-visible xl:pb-0">
          {STAGES.map((title, stage) => {
            const column = orders.filter((o) => o.stage === stage);
            return (
              <section key={title} aria-label={title} className="flex w-[82%] shrink-0 snap-start flex-col rounded-2xl border border-hairline bg-dusk sm:w-72 xl:min-h-0 xl:w-auto">
                <h2 className="flex items-center gap-2 px-3 py-3">
                  <StageBadge stage={stage} />
                  <span className="text-[13px] font-bold text-muted">{column.length}</span>
                </h2>
                <ul className="flex flex-1 flex-col gap-2 px-2 pb-2 xl:min-h-0 xl:overflow-y-auto">
                  {column.map((order) => (
                    <Order key={order.id} order={order} time={times.get(order.slotId) ?? ""} />
                  ))}
                  {column.length === 0 && <li className="px-1 text-[13px] text-muted">Aucune commande à cette étape.</li>}
                </ul>
                <p className="flex justify-between gap-2 border-t border-hairline px-3 py-2 text-[13px] text-muted">
                  <span>{boxes(column)} box</span>
                  <span>
                    Valeur <strong className="text-cream">{formatPrice(column.reduce((sum, o) => sum + o.amount, 0))}</strong>
                  </span>
                </p>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
