import {
  ConflictError,
  isRecordNotFound,
  NotFoundError,
} from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { OrderForActions, PricedLine } from "../types";
import {
  buildDates,
  buildItems,
  buildPricing,
  buildRefund,
  orderDetailsInclude,
} from "./utils/mappers";
import { calculatePricing } from "./pricing";
import { isPayable } from "./utils/util";
import type { Prisma } from "../../generated/prisma/client";
import type { ListOrdersData } from "./utils/schemas";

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

    // Lock products in a fixed order (by id), so two orders with the same products
    // in a different order can't deadlock each other.
    const itemsInLockOrder = [...items].sort((a, b) =>
      a.productId.localeCompare(b.productId),
    );

    for (const item of itemsInLockOrder) {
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
      try {
        await tx.product.update({
          where: { id: product.id, inStock: { gte: item.quantity } },
          data: { inStock: { decrement: item.quantity } },
        });
      } catch (error) {
        if (isRecordNotFound(error)) {
          throw new ConflictError(`Not enough stock for ${product.name}`);
        }
        throw error;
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

export async function getCustomerOrder(id: string, email: string) {
  const order = await prisma.order.findFirst({
    where: { id, customer: { email } },
    include: orderDetailsInclude,
  });

  if (!order) {
    throw new NotFoundError(`Order not found: ${id}`);
  }

  return {
    id: order.id,
    deliveryCountry: order.deliveryCountry,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    items: buildItems(order),
    pricing: buildPricing(order),
    refund: buildRefund(order),
    dates: buildDates(order),
    availableActions: getCustomerActions(order),
  };
}

export async function getCustomerOrders(email: string, data: ListOrdersData) {
  const { paymentStatus, page, pageSize } = data;

  const where: Prisma.OrderWhereInput = {
    customer: { email },
    ...(paymentStatus && { paymentStatus }),
  };

  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { items: true } } },
    }),
    prisma.order.count({ where }),
  ]);

  const mapData = orders.map((order) => ({
    id: order.id,
    productsCount: order._count.items,
    totalMinor: order.totalMinor,
    currency: order.currency,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
  }));

  return {
    data: mapData,
    pagination: { page, pageSize, total },
  };
}

// Customer: pay while pending, request a refund once paid
function getCustomerActions(order: OrderForActions) {
  if (isPayable(order)) {
    return ["pay"];
  }
  if (order.paymentStatus === "paid" && !order.refund) {
    return ["request_refund"];
  }
  return [];
}
