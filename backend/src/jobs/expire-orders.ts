import { prisma } from "../lib/prisma";

// Expires pending orders past their 10 minutes: returns the stock and
// counts the order as abandoned for the customer.
export async function expireOrders() {
  const expired = await prisma.$transaction(async (tx) => {
    // Only orders still pending and past expiresAt are changed, so a payment that got there first is never overwritten.
    const orders = await tx.order.updateManyAndReturn({
      where: { paymentStatus: "pending", expiresAt: { lte: new Date() } },
      data: { paymentStatus: "expired", orderStatus: "cancelled" },
      select: { id: true, customerId: true },
    });

    for (const order of orders) {
      const items = await tx.orderItem.findMany({
        where: { orderId: order.id },
      });

      for (const item of items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { inStock: { increment: item.quantity } },
        });
      }

      await tx.customer.update({
        where: { id: order.customerId },
        data: { abandonedOrdersCount: { increment: 1 } },
      });
    }

    return orders.length;
  });

  if (expired > 0) {
    console.log(`[expire-orders] Expired ${expired} order(s)`);
  }
}
