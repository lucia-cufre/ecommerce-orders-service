import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";

export const ALICE = "alice@example.com";
export const SEAN = "sean@example.com";

// Empties the test database and inserts a small, known set of data.
export async function resetDatabase() {
  // Safety net: never wipe a database that isn't the test one
  if (!process.env.DATABASE_URL?.includes("_test")) {
    throw new Error("Refusing to reset a database that isn't a test database");
  }

  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE outbox_events, refunds, payment_attempts, order_items, orders,
      discount_coupons, products, customers CASCADE
  `);

  await prisma.customer.createMany({
    data: [
      { id: "cus_alice", name: "Alice Smith", email: ALICE, deliveryCountry: "GB", orderCurrency: "GBP" },
      { id: "cus_sean", name: "Sean Murphy", email: SEAN, deliveryCountry: "IE", orderCurrency: "EUR" },
    ],
  });

  await prisma.product.createMany({
    data: [
      {
        id: "prd_lamp",
        name: "Desk Lamp",
        inStock: 10,
        allowSellingWhenOutOfStock: false,
        category: null,
        priceGbpMinor: 2999,
        priceEurMinor: 3499,
      },
      {
        id: "prd_monitor",
        name: "Monitor",
        inStock: 2,
        allowSellingWhenOutOfStock: false,
        category: "electronics",
        priceGbpMinor: 31999,
        priceEurMinor: 36999,
      },
      {
        id: "prd_chair",
        name: "Office Chair",
        inStock: 0,
        allowSellingWhenOutOfStock: true, // backorders allowed
        category: "furniture",
        priceGbpMinor: 12999,
        priceEurMinor: 14999,
      },
    ],
  });
}

export async function stockOf(productId: string) {
  const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  return product.inStock;
}

export function createOrder(
  email = ALICE,
  items: { productId: string; quantity: number }[] = [{ productId: "prd_lamp", quantity: 1 }],
) {
  return request(app).post("/orders").send({ email, items });
}

export function pay(orderId: string, success: boolean, email = ALICE) {
  return request(app).post(`/orders/${orderId}/payments`).query({ email }).send({ success });
}

// Creates an order and pays it successfully. Returns the order id.
export async function createPaidOrder(email = ALICE) {
  const created = await createOrder(email);
  await pay(created.body.id, true, email);
  return created.body.id as string;
}

// Moves an order's payment deadline into the past, as if its 10 minutes had passed
export function makeOverdue(orderId: string) {
  return prisma.order.update({
    where: { id: orderId },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
}