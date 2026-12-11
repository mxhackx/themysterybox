// Reçu et facture d'une commande payée. L'adresse porte l'identifiant de la commande,
// un UUID impossible à deviner : qui a le lien a le document.
import type { Pool } from "pg";
import { UUID } from "./orders";
import { toLocalInput } from "./schedule";

export const receiptPath = (orderId: string) => `/recu/${orderId}`;
export const invoicePath = (orderId: string) => `/facture/${orderId}`;

export type Receipt = {
  id: string;
  /** « F-2026-00012 » */
  invoice: string;
  /** Jour du paiement, heure du Bénin : « 2026-12-11 ». */
  paidOn: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  deliveryDate: string;
  time: string;
  quantity: number;
  amount: number;
  operator: string;
  code: string;
  delivered: boolean;
};

/** `null` tant que la commande n'est pas payée. */
export async function getReceipt(db: Pool, orderId: string): Promise<Receipt | null> {
  if (!UUID.test(orderId)) return null;
  const { rows } = await db.query(
    `select o.id, o.facture, o.paye_le, o.statut, o.adresse, o.montant, o.quantite, o.operateur, o.code_livraison,
       c.prenom, c.nom, c.email, c.telephone, w.date_livraison::text as day, to_char(s.heure, 'HH24"h"MI') as time
     from orders o join customers c on c.id = o.customer_id join slots s on s.id = o.slot_id
       join weeks w on w.id = o.week_id
     where o.id = $1 and o.statut in ('paye', 'livre')`,
    [orderId],
  );
  const o = rows[0];
  if (!o) return null;
  const paidOn = toLocalInput(o.paye_le).slice(0, 10);
  return {
    id: o.id,
    invoice: `F-${paidOn.slice(0, 4)}-${String(o.facture).padStart(5, "0")}`,
    paidOn,
    name: `${o.prenom} ${o.nom}`,
    email: o.email,
    phone: o.telephone,
    address: o.adresse,
    deliveryDate: o.day,
    time: o.time,
    quantity: o.quantite,
    amount: o.montant,
    operator: o.operateur,
    code: o.code_livraison,
    delivered: o.statut === "livre",
  };
}
