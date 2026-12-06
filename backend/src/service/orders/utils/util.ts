import type { OrderForActions } from "../../types";

// Checks expiresAt too, so an order past its 10 minutes doesn't offer "pay"
// even if the expiration job hasn't marked it yet.
export function isPayable(order: OrderForActions) {
  return order.paymentStatus === "pending" && order.expiresAt > new Date();
}