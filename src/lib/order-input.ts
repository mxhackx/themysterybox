// Règles de saisie, partagées par le formulaire et le serveur.
import { box } from "@/config/box";
import { isAllergyId, type AllergyId } from "./allergies";

export const OPERATORS = [
  { id: "MTN", label: "MTN MoMo" },
  { id: "Moov", label: "Moov Money" },
  { id: "Celtiis", label: "Celtiis Cash" },
] as const;

export type Operator = (typeof OPERATORS)[number]["id"];

export type Position = { latitude: number; longitude: number };

export type Details = {
  operator: Operator;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** `null` : on débite le numéro de contact. */
  payPhone: string | null;
  address: string;
  position: Position | null;
};

export type OrderInput = Details & {
  weekId: number;
  slotId: number;
  quantity: number;
  allergies: AllergyId[];
  otherAllergy: string;
};

const MAX = { name: 60, email: 254, address: 200, allergy: 100 };

/** 10 chiffres, avec ou sans l'indicatif +229. */
export function phoneDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 13 && digits.startsWith("229") ? digits.slice(3) : digits;
}

function phoneError(value: string): string {
  const digits = phoneDigits(value);
  if (digits.length >= 2 && !digits.startsWith("01")) return "Le numéro commence par 01.";
  const missing = 10 - digits.length;
  if (missing > 0) return `Il manque ${missing} chiffre${missing > 1 ? "s" : ""}.`;
  return missing < 0 ? "Il y a des chiffres en trop." : "";
}

const textError = (value: string, max: number, empty: string) =>
  !value.trim() ? empty : value.length > max ? "C’est trop long." : "";

export type FieldName = "firstName" | "lastName" | "email" | "phone" | "payPhone" | "address";

export function fieldErrors(details: Details): Record<FieldName, string> {
  const email = details.email.trim();
  return {
    firstName: textError(details.firstName, MAX.name, "On a besoin de ton prénom."),
    lastName: textError(details.lastName, MAX.name, "On a besoin de ton nom."),
    email:
      email.length <= MAX.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
        ? ""
        : "Cette adresse n’est pas complète.",
    phone: phoneError(details.phone),
    payPhone: details.payPhone === null ? "" : phoneError(details.payPhone),
    address: textError(details.address, MAX.address, "Dis-nous où te livrer."),
  };
}

const isText = (value: unknown): value is string => typeof value === "string";
const isId = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;
const isCoordinate = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;

/** Vérifie une donnée venue du navigateur. `null` si elle est invalide. */
export function parseOrderInput(raw: unknown): OrderInput | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const { weekId, slotId, quantity, allergies, otherAllergy, operator, firstName, lastName } = r;
  const { email, phone, payPhone, address, position } = r;

  if (!isId(weekId) || !isId(slotId)) return null;
  if (!isId(quantity) || quantity > box.maxPerOrder) return null;
  if (!Array.isArray(allergies) || allergies.length === 0 || !allergies.every(isAllergyId)) return null;
  if (allergies.includes("aucune") && allergies.length > 1) return null;
  if (!isText(otherAllergy) || otherAllergy.length > MAX.allergy) return null;
  if (allergies.includes("autre") && !otherAllergy.trim()) return null;
  if (!OPERATORS.some((o) => o.id === operator)) return null;
  if (!isText(firstName) || !isText(lastName) || !isText(email)) return null;
  if (!isText(phone) || !isText(address) || !(payPhone === null || isText(payPhone))) return null;

  let place: Position | null = null;
  if (position !== null) {
    const p = position as Partial<Position> | undefined;
    if (!isCoordinate(p?.latitude, 90) || !isCoordinate(p?.longitude, 180)) return null;
    place = { latitude: p.latitude, longitude: p.longitude };
  }

  const details: Details = {
    operator: operator as Operator,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.trim(),
    phone,
    payPhone,
    address: address.trim(),
    position: place,
  };
  if (Object.values(fieldErrors(details)).some(Boolean)) return null;

  return {
    ...details,
    phone: phoneDigits(phone),
    payPhone: payPhone === null ? null : phoneDigits(payPhone),
    weekId,
    slotId,
    quantity,
    allergies: [...new Set(allergies)],
    otherAllergy: allergies.includes("autre") ? otherAllergy.trim() : "",
  };
}
