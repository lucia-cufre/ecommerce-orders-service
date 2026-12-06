import type { Prisma, Product, RefundStatus } from "../generated/prisma/client";

export type CustomerWithCoupons = Prisma.CustomerGetPayload<{
  include: { coupons: true };
}>;

export type OrderItemInput = {
  productId: string;
  quantity: number; 
};

export type PricingProduct = Pick<
  Product,
  "id" | "category" | "priceGbpMinor" | "priceEurMinor"
>;

export type PricedLine = {
  productId: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number; // unitPriceMinor × quantity
};

export type PricingResult = {
  lines: PricedLine[];
  subtotalMinor: number;
  discountMinor: number;
  vatRate: number; // 20 or 23
  vatMinor: number;
  totalMinor: number;
};

export type OrderForActions = {
  paymentStatus: string;
  expiresAt: Date;
  refund: { status: RefundStatus } | null;
};