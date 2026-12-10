import { box } from "@/config/box";

const price = new Intl.NumberFormat("fr-FR");
const day = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: box.timeZone,
});

export const formatPrice = (xof: number) => `${price.format(xof)} F CFA`;

/** « lundi 14 décembre » */
export const formatDay = (date: Date) => day.format(date);
