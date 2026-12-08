import { sendRefund } from "../lib/payment-provider";
import { prisma } from "../lib/prisma";

const BATCH_SIZE = 10;

// Processes approved refunds: on success, the order is refunded and its stock returned;
// on failure, the refund is marked failed and the order goes back to paid.
export async function processRefunds() {
  for (let i = 0; i < BATCH_SIZE; i++) {
    const processed = await processNextRefund();
    if (!processed) return; // nothing left to process
  }
}

// Locks one approved refund, sends it to the provider and saves the result,
// all in one transaction. Returns false when there was nothing to process.
async function processNextRefund() {
  return prisma.$transaction(
    async (tx) => {
      // SKIP LOCKED: if another worker is already processing a refund, this one
      // takes the next one instead, so the provider is never asked to refund twice.
      const [row] = await tx.$queryRaw<{ id: string; order_id: string; amount_minor: number }[]>`
        SELECT id, order_id, amount_minor FROM refunds
        WHERE status = 'approved'
        ORDER BY created_at
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      `;
      if (!row) return false;

      let succeeded = true;
      try {
        await sendRefund(row.order_id, row.amount_minor);
      } catch (error) {
        succeeded = false;
        console.warn(`[refund] Refund for order ${row.order_id} failed`, error);
      }

      await tx.refund.update({
        where: { id: row.id },
        data: { status: succeeded ? "succeeded" : "failed" },
      });

      // The provider couldn't refund the money: the order goes back to paid
      // and nothing else changes (no stock returned).
      if (!succeeded) {
        await tx.order.update({
          where: { id: row.order_id },
          data: { paymentStatus: "paid" },
        });
        return true;
      }

      const order = await tx.order.update({
        where: { id: row.order_id },
        data: { paymentStatus: "refunded", orderStatus: "refunded", refundedAt: new Date() },
        include: { items: true },
      });

      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { inStock: { increment: item.quantity } },
        });
      }

      return true;
    },
    { timeout: 30_000 },
  );
}