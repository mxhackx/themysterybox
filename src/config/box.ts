// Valeurs provisoires, à confirmer avec le client (voir README).
export const box = {
  name: "La box du lundi",
  chef: "Koffi Adjovi", // nom provisoire, fictif
  city: "Cotonou",
  priceXof: 5000, // livraison comprise ; modifiable par semaine dans /equipe
  weeklyStock: 150, // stock de la première semaine ; réglable ensuite dans /equipe
  maxStock: 1000,
  maxPerOrder: 5, // pour qu'une seule personne ne vide pas le stock
  // Numéro affiché en bas des pages et donné par le chat.
  contact: "+22959831293",
  // Mentions du vendeur sur la facture. Les champs vides n'apparaissent pas.
  seller: { name: "", address: "", taxId: "", register: "" },
  // Bénin : UTC+1 toute l’année, sans heure d’été.
  timeZone: "Africa/Porto-Novo",
  utcOffsetMinutes: 60,
  // Valeurs de la première semaine (un lundi) ; ensuite tout se règle dans /equipe.
  cutoff: { hour: 12, minute: 30 },
  delivery: { startHour: 18, endHour: 20, slotMinutes: 30 },
} as const;
