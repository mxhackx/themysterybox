// Valeurs provisoires, à confirmer avec le client (voir README).
export const box = {
  name: "La box mystère du chef",
  chef: "Chef Sèna", // nom fictif
  city: "Cotonou",
  priceXof: 5000, // livraison comprise
  weeklyStock: 150,
  // Bénin : UTC+1 toute l'année, sans heure d'été.
  utcOffsetMinutes: 60,
  cutoff: { hour: 12, minute: 30 }, // le lundi
  delivery: { startHour: 18, endHour: 20, slotMinutes: 30 },
} as const;
