import type { AllergyId } from "@/lib/allergies";
import type { Details } from "@/lib/order-input";

export type FormData = Details & {
  allergies: AllergyId[];
  otherAllergy: string;
  slotId: number | null;
  quantity: number;
};

export type FormState = { step: 1 | 2 | 3; orderId: string | null; data: FormData };

export const emptyState: FormState = {
  step: 1,
  orderId: null,
  data: {
    allergies: [],
    otherAllergy: "",
    slotId: null,
    quantity: 1,
    operator: "MTN",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    payPhone: null,
    address: "",
    position: null,
  },
};

// sessionStorage : les réponses survivent à un rechargement, pas à la fermeture de l'onglet.
const KEY = "box-commande";

export function loadState(): FormState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as FormState | null;
    if (!saved?.data) return emptyState;
    return { ...emptyState, ...saved, data: { ...emptyState.data, ...saved.data } };
  } catch {
    return emptyState;
  }
}

export function saveState(state: FormState) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Stockage refusé (navigation privée) : le formulaire marche sans.
  }
}
