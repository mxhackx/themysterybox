// Adresses des documents d'une commande. Module sans dépendance : il est aussi chargé par
// le navigateur, où rien du code serveur (base, crypto) ne doit suivre.
export const receiptPath = (orderId: string) => `/recu/${orderId}`;
export const invoicePath = (orderId: string) => `/facture/${orderId}`;
