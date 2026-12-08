import type { Prisma } from "../../generated/prisma/client";
import { NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { OrderForActions } from "../types";
import {
  buildConfirmationEmail,
  buildDates,
  buildItems,
  buildPaymentAttempts,
  buildPricing,
  buildRefund,
  orderDetailsInclude,
} from "./utils/mappers";
import type { ListOrdersData } from "./utils/schemas";

export async function getAllOrdersForManagement(data: ListOrdersData) {
  const { email, paymentStatus, page, pageSize } = data;

  const where: Prisma.OrderWhereInput = {
    ...(email && { customer: { email } }),
    ...(paymentStatus && { paymentStatus }),
  };

  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        customer: { select: { email: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);

  const mapData = orders.map((order) => ({
    id: order.id,
    customerEmail: order.customer.email,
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

// Management view: any order, with the internal details support needs
export async function getOrderForManagement(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: orderDetailsInclude,
  });
  if (!order) {
    throw new NotFoundError(`Order not found: ${id}`);
  }

  return {
    id: order.id,
    customer: order.customer,
    deliveryCountry: order.deliveryCountry,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    items: buildItems(order),
    pricing: buildPricing(order),
    refund: buildRefund(order),
    dates: buildDates(order),
    paymentAttempts: buildPaymentAttempts(order),
    confirmationEmail: buildConfirmationEmail(order),
    availableActions: getManagementActions(order),
  };
}

function getManagementActions(order: OrderForActions) {
  if (order.refund?.status === "requested") {
    return ["approve_refund", "reject_refund"];
  }
  if (order.refund?.status === "failed") {
    return ["retry_refund"];
  }
  return [];
}
