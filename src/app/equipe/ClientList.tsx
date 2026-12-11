import { formatDay, formatPrice } from "@/lib/format";
import type { Client } from "@/lib/team";
import { ContactLinks, href, matches, phone, Search, Segmented, Stats, Table, td } from "./crm";

type Props = { clients: Client[]; query: string; who: "tous" | "fideles"; sort: "recents" | "depense" };

/** Tous les clients qui ont payé au moins une fois. */
export function ClientList({ clients, query, who, sort }: Props) {
  const regulars = clients.filter((c) => c.orders > 1);
  const total = clients.reduce((sum, c) => sum + c.spent, 0);
  const orders = clients.reduce((sum, c) => sum + c.orders, 0);
  const shown = (who === "fideles" ? regulars : clients).filter((c) => matches(query, c.name, c.email, c.phone, c.address));
  if (sort === "depense") shown.sort((a, b) => b.spent - a.spent);
  const params = { vue: "clients", qui: who === "tous" ? undefined : who, tri: sort === "recents" ? undefined : sort, q: query };

  return (
    <>
      <Stats
        items={[
          { label: "Clients", value: String(clients.length), hint: "ont payé au moins une fois", tone: "violet" },
          { label: "Fidèles", value: String(regulars.length), hint: "2 commandes ou plus", tone: "flame" },
          { label: "Encaissé", value: formatPrice(total), hint: `${orders} commande${orders > 1 ? "s" : ""}`, tone: "azure" },
          { label: "Panier moyen", value: formatPrice(orders ? Math.round(total / orders) : 0), hint: "par commande", tone: "red" },
        ]}
      />
      <Segmented
        label="Clients à afficher"
        items={[
          { label: "Tous les clients", count: clients.length, on: who === "tous", href: href({ ...params, qui: undefined }) },
          { label: "Fidèles", count: regulars.length, on: who === "fideles", href: href({ ...params, qui: "fideles" }) },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Search query={query} keep={{ vue: "clients", qui: params.qui, tri: params.tri }} label="Rechercher un client" />
        <Segmented
          label="Tri"
          items={[
            { label: "Plus récents", on: sort === "recents", href: href({ ...params, tri: undefined }) },
            { label: "Plus dépensé", on: sort === "depense", href: href({ ...params, tri: "depense" }) },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <p className="text-ash">{clients.length ? "Aucun client ne correspond." : "Aucun client pour le moment."}</p>
      ) : (
        <Table caption="Clients" head={["Nom", "Téléphone", "Contacts en ligne", "Commandes", "Box", "Dépensé", "Dernière livraison"]}>
          {shown.map((client) => (
            <tr key={client.email}>
              <td className={td}>
                <span className="block font-extrabold">{client.name}</span>
                <a href={`mailto:${client.email}`} className="text-[13px] text-muted hover:underline">
                  {client.email}
                </a>
              </td>
              <td className={`${td} whitespace-nowrap tabular-nums`}>
                <a href={`tel:+229${client.phone}`} className="inline-flex min-h-11 items-center hover:underline">
                  {phone(client.phone)}
                </a>
              </td>
              <td className={td}>
                <ContactLinks name={client.name} number={client.phone} address={client.address} />
              </td>
              <td className={`${td} tabular-nums`}>{client.orders}</td>
              <td className={`${td} tabular-nums`}>{client.boxes}</td>
              <td className={`${td} font-extrabold whitespace-nowrap tabular-nums`}>{formatPrice(client.spent)}</td>
              <td className={`${td} whitespace-nowrap`}>{formatDay(new Date(`${client.lastDelivery}T12:00:00Z`))}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
