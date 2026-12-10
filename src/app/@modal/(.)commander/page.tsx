import { OrderScreen } from "@/app/commander/OrderScreen";
import { ModalShell } from "@/app/commander/Shells";

export default function OrderModal() {
  return (
    <ModalShell>
      <OrderScreen />
    </ModalShell>
  );
}
