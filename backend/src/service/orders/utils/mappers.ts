import type { Prisma } from "../../../generated/prisma/client";

export const orderDetailsInclude = {
  customer: { select: { id: true, name: true, email: true } },
  items: { include: { product: { select: { name: true } } } },
  payments: { orderBy: { createdAt: "asc" } },
  refund: true,
  outboxEvents: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.OrderInclude;

export type OrderWithDetails = Prisma.OrderGetPayload<{
  include: typeof orderDetailsInclude;
}>;

export function buildItems(order: OrderWithDetails) {
  return order.items.map((item) => ({
    productId: item.productId,
    name: item.product.name,
    quantity: item.quantity,
    unitPriceMinor: item.unitPriceMinor,
    lineTotalMinor: item.lineTotalMinor,
  }));
}

export function buildPricing(order: OrderWithDetails) {
  return {
    currency: order.currency,
    couponCode: order.couponCode,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    vatRate: order.vatRate,
    vatMinor: order.vatMinor,
    totalMinor: order.totalMinor,
  };
}

// null = no refund requested
export function buildRefund(order: OrderWithDetails) {
  if (!order.refund) {
    return null;
  }
  return {
    status: order.refund.status,
    amountMinor: order.refund.amountMinor,
    requestedAt: order.refund.createdAt,
  };
}

export function buildDates(order: OrderWithDetails) {
  return {
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    paidAt: order.paidAt,
    refundedAt: order.refundedAt,
  };
}

export function buildPaymentAttempts(order: OrderWithDetails) {
  return order.payments.map((payment) => ({
    status: payment.status,
    createdAt: payment.createdAt,
  }));
}

// Latest confirmation email event (null until the order is paid)
export function buildConfirmationEmail(order: OrderWithDetails) {
  const latest = order.outboxEvents[0];
  if (!latest) {
    return null;
  }
  return {
    status: latest.status,
    attempts: latest.attempts,
    lastError: latest.lastError,
    processedAt: latest.processedAt,
  };
}
