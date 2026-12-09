import type { Currency } from "./types";

export function formatMoney(minor: number, currency: Currency) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(
    minor / 100,
  );
}

// "refund_pending" -> "refund pending"
export const formatStatus = (status: string) => status.replace(/_/g, " ");
