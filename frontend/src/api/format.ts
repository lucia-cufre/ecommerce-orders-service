import type { Currency, Product } from "./types";

export function formatMoney(minor: number, currency: Currency) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(
    minor / 100,
  );
}

// "refund_pending" -> "refund pending"
export const formatStatus = (status: string) => status.replace(/_/g, " ");

// "£29.99 · €34.99", showing only the currencies the product is sold in
export function formatPrices(product: Product) {
  const prices = [];
  if (product.priceGbpMinor !== null) {
    prices.push(formatMoney(product.priceGbpMinor, "GBP"));
  }
  if (product.priceEurMinor !== null) {
    prices.push(formatMoney(product.priceEurMinor, "EUR"));
  }
  return prices.join(" · ");
}
