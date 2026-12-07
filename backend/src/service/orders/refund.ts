import { ConflictError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

// The customer requests a full refund of a paid order. Management approves or rejects it later.
export async function requestRefund(orderId: string, email: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, customer: { email } },
    });
    if (!order) {
      throw new NotFoundError(`Order not found: ${orderId}`);
    }

    // Conditional update: only a paid order can move to refund_pending.
    // A second request (or a request on an unpaid order) changes nothing.
    const { count } = await tx.order.updateMany({
      where: { id: orderId, paymentStatus: "paid" },
      data: { paymentStatus: "refund_pending" },
    });
    if (count === 0) {
      throw new ConflictError(
        `A refund can't be requested for order ${orderId} (payment status: ${order.paymentStatus})`,
      );
    }

    await tx.refund.create({
      data: {
        orderId,
        status: "requested",
        amountMinor: order.totalMinor, // full refund only
      },
    });
  });
}