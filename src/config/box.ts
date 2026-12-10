// Valeurs provisoires, à confirmer avec le client (voir README).
export const box = {
  name: "La box du lundi",
  chef: "Afi Adjovi", // nom provisoire des maquettes
  city: "Cotonou",
  priceXof: 5000, // livraison comprise ; modifiable par semaine dans /equipe
  weeklyStock: 150, // fixe
  // Bénin : UTC+1 toute l’année, sans heure d’été.
  timeZone: "Africa/Porto-Novo",
  utcOffsetMinutes: 60,
  cutoff: { hour: 12, minute: 30 }, // le lundi
  delivery: { startHour: 18, endHour: 20, slotMinutes: 30 },
} as const;
