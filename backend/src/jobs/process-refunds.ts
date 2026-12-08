import { isRecordNotFound } from "../lib/errors";
import { sendRefund } from "../lib/payment-provider";
import { prisma } from "../lib/prisma";

const BATCH_SIZE = 10;

// Processes approved refunds: on success, the order is refunded and its stock returned;
// on failure, the refund is marked failed and the order stays paid.
export async function processRefunds() {
  const refunds = await prisma.refund.findMany({
    where: { status: "approved" },
    orderBy: { createdAt: "asc" },
    take: BATCH_SIZE,
  });

  for (const refund of refunds) {
    let succeeded = true;
    try {
      await sendRefund(refund.orderId, refund.amountMinor);
    } catch (error) {
      succeeded = false;
      console.warn(`[refund] Refund for order ${refund.orderId} failed`, error);
    }

    await prisma.$transaction(async (tx) => {
      // Conditional update: if another worker already processed it, nothing happens
      try {
        await tx.refund.update({
          where: { id: refund.id, status: "approved" },
          data: { status: succeeded ? "succeeded" : "failed" },
        });
      } catch (error) {
        if (isRecordNotFound(error)) return;
        throw error;
      }

      if (!succeeded) {
        await tx.order.update({
          where: { id: refund.orderId },
          data: { paymentStatus: "paid" },
        });
        return;
      }

      const order = await tx.order.update({
        where: { id: refund.orderId },
        data: {
          paymentStatus: "refunded",
          orderStatus: "refunded",
          refundedAt: new Date(),
        },
        include: { items: true },
      });

      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { inStock: { increment: item.quantity } },
        });
      }
    });
  }
}
