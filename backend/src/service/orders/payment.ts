import {
  ConflictError,
  isRecordNotFound,
  NotFoundError,
} from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { isPayable } from "./utils/util";

export type PaymentResult = "success" | "failed";

export async function payOrder(
  orderId: string,
  email: string,
  success: boolean,
): Promise<PaymentResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, customer: { email } },
      include: {
        customer: true,
        items: { include: { product: { select: { name: true } } } },
        refund: true,
      },
    });
    if (!order) {
      throw new NotFoundError(`Order not found: ${orderId}`);
    }

    // Only pending orders within their 10 minutes can be paid
    if (!isPayable(order)) {
      throw new ConflictError(
        `Order ${orderId} can't be paid (payment status: ${order.paymentStatus})`,
      );
    }

    // Failed attempt: record it and leave the order pending, so the customer can retry.
    // return instead of throwing, otherwise the transaction would roll back the attempt.
    if (!success) {
      await tx.paymentAttempt.create({
        data: { orderId, status: "failed" },
      });
      return "failed";
    }

    // Successful attempt: mark the order as paid, but only if it's still pending and not expired.
    // If the expiration job or another payment got there first, no rows are updated.
    const now = new Date();
    try {
      await tx.order.update({
        where: {
          id: orderId,
          paymentStatus: "pending",
          expiresAt: { gt: now },
        },
        data: { paymentStatus: "paid", orderStatus: "confirmed", paidAt: now },
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictError(`Order ${orderId} can no longer be paid`);
      }
      throw error;
    }

    await tx.paymentAttempt.create({
      data: { orderId, status: "success" },
    });

    await tx.customer.update({
      where: { id: order.customerId },
      data: { completedOrdersCount: { increment: 1 } },
    });

    // Confirmation email, sent later by the worker (outbox pattern).
    // Same transaction: if the payment is saved, the email can't be lost.
    await tx.outboxEvent.create({
      data: {
        orderId,
        eventType: "order_confirmation_email",
        payload: {
          to: order.customer.email,
          customerName: order.customer.name,
          orderId,
          currency: order.currency,
          items: order.items.map((item) => ({
            name: item.product.name,
            quantity: item.quantity,
            lineTotalMinor: item.lineTotalMinor,
          })),
          subtotalMinor: order.subtotalMinor,
          discountMinor: order.discountMinor,
          vatRate: order.vatRate,
          vatMinor: order.vatMinor,
          totalMinor: order.totalMinor,
        },
      },
    });

    return "success";
  });
}
