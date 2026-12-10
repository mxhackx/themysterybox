import type { Metadata } from "next";
import { box } from "@/config/box";
import { OrderScreen } from "./OrderScreen";
import { PageShell } from "./Shells";

export const metadata: Metadata = {
  title: "Commander",
  description: `Réserve ta box du lundi à ${box.city}.`,
  alternates: { canonical: "/commander" },
};

export default function OrderPage() {
  return (
    <PageShell>
      <OrderScreen />
    </PageShell>
  );
}
