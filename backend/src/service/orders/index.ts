import { ConflictError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { PricedLine } from "../types";
import { calculatePricing } from "./pricing";

export const PAYMENT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export async function createOrder(
  email: string,
  items: Array<{ productId: string; quantity: number }>,
  couponCode?: string,
) {
  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { email },
      include: { coupons: true },
    });
    if (!customer) {
      throw new NotFoundError(`Customer not found: ${email}`);
    }
    const productIds = items.map((item) => item.productId);
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
    });

    const pricing = calculatePricing(customer, items, products, couponCode);

    for (const item of items) {
      const product = products.find((p) => p.id === item.productId)!;

      if (product.allowSellingWhenOutOfStock) {
        // Backorders allowed: stock can go below zero
        await tx.product.update({
          where: { id: product.id },
          data: { inStock: { decrement: item.quantity } },
        });
        continue;
      }

      // Only decrement if there is enough stock (atomic check + update)
      const { count } = await tx.product.updateMany({
        where: { id: product.id, inStock: { gte: item.quantity } },
        data: { inStock: { decrement: item.quantity } },
      });
      if (count === 0) {
        throw new ConflictError(`Not enough stock for ${product.name}`);
      }
    }

    // 5. Save the order with its lines
    return tx.order.create({
      data: {
        customerId: customer.id,
        deliveryCountry: customer.deliveryCountry,
        currency: customer.orderCurrency,
        couponCode: couponCode ?? null,
        subtotalMinor: pricing.subtotalMinor,
        discountMinor: pricing.discountMinor,
        vatRate: pricing.vatRate,
        vatMinor: pricing.vatMinor,
        totalMinor: pricing.totalMinor,
        expiresAt: new Date(Date.now() + PAYMENT_WINDOW_MS),
        items: {
          create: pricing.lines.map((line: PricedLine) => ({
            productId: line.productId,
            quantity: line.quantity,
            unitPriceMinor: line.unitPriceMinor,
            lineTotalMinor: line.lineTotalMinor,
          })),
        },
      },
      include: { items: true },
    });
  });
}
