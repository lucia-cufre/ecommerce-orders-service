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
  return await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, customer: { email } },
    });
    if (!order) {
      throw new NotFoundError(`Order not found: ${orderId}`);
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

    return getCustomerOrder(orderId, email);
  });
}