import {
  ConflictError,
  isRecordNotFound,
  NotFoundError,
} from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { getCustomerOrder } from "./customer";
import { getOrderForManagement } from "./management";

// The customer requests a full refund of a paid order. Management approves or rejects it later.
export async function requestRefund(orderId: string, email: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, customer: { email } },
      include: { refund: true },
    });
    if (!order) {
      throw new NotFoundError(`Order not found: ${orderId}`);
    }

    // Full refunds only: one refund per order. A rejected refund is final, and the
    // order is back to "paid", so the status check below wouldn't catch it.
    if (order.refund) {
      throw new ConflictError(
        `A refund was already requested for order ${orderId} (refund status: ${order.refund.status})`,
      );
    }

    // Conditional update: only a paid order can move to refund_pending.
    // A second request (or a request on an unpaid order) changes nothing.
    try {
      await tx.order.update({
        where: { id: orderId, paymentStatus: "paid" },
        data: { paymentStatus: "refund_pending" },
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictError(
          `A refund can't be requested for order ${orderId} (payment status: ${order.paymentStatus})`,
        );
      }
      throw error;
    }

    await tx.refund.create({
      data: {
        orderId,
        status: "requested",
        amountMinor: order.totalMinor, // full refund only
      },
    });
  });

  return getCustomerOrder(orderId, email);
}

// Management approves a requested refund. The worker processes it afterwards.
export async function approveRefund(orderId: string) {
  try {
    await prisma.refund.update({
      where: { orderId, status: "requested" },
      data: { status: "approved" },
    });
    return getOrderForManagement(orderId);
  } catch (error) {
    if (isRecordNotFound(error)) {
      throw new ConflictError(
        `Order ${orderId} has no refund waiting for approval`,
      );
    }
    throw error;
  }
}

// Management rejects a requested refund. The order goes back to paid.
export async function rejectRefund(orderId: string) {
  await prisma.$transaction(async (tx) => {
    try {
      await tx.refund.update({
        where: { orderId, status: "requested" },
        data: { status: "rejected" },
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictError(
          `Order ${orderId} has no refund waiting for approval`,
        );
      }
      throw error;
    }

    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: "paid" },
    });
  });

  return getOrderForManagement(orderId);
}

// Management retries a refund the provider couldn't process. The worker picks it up again.
export async function retryRefund(orderId: string) {
  await prisma.$transaction(async (tx) => {
    try {
      await tx.refund.update({
        where: { orderId, status: "failed" },
        data: { status: "approved" },
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictError(
          `Order ${orderId} has no failed refund to retry`,
        );
      }
      throw error;
    }

    // Back to refund_pending while the worker processes it again
    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: "refund_pending" },
    });
  });

  return getOrderForManagement(orderId);
}
