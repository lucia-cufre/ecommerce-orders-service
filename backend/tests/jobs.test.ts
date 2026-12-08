import { beforeEach, describe, expect, it } from "vitest";
import { expireOrders } from "../src/jobs/expire-orders";
import { processOutbox } from "../src/jobs/process-outbox";
import { prisma } from "../src/lib/prisma";
import { createOrder, createPaidOrder, makeOverdue, resetDatabase, stockOf } from "./helpers";

beforeEach(async () => {
  await resetDatabase();
  process.env.EMAIL_FAILURE_RATE = "0";
});

describe("expireOrders", () => {
  it("expires unpaid orders past their 10 minutes and returns their stock", async () => {
    const order = await createOrder(undefined, [{ productId: "prd_lamp", quantity: 2 }]);
    await makeOverdue(order.body.id);
    expect(await stockOf("prd_lamp")).toBe(8);

    await expireOrders();

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.body.id } });
    expect(saved.paymentStatus).toBe("expired");
    expect(saved.orderStatus).toBe("expired");
    expect(await stockOf("prd_lamp")).toBe(10);

    const customer = await prisma.customer.findUniqueOrThrow({ where: { id: "cus_alice" } });
    expect(customer.abandonedOrdersCount).toBe(1);
  });

  it("doesn't expire orders that still have time left", async () => {
    const order = await createOrder();

    await expireOrders();

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.body.id } });
    expect(saved.paymentStatus).toBe("pending");
  });

  it("never touches a paid order, even if its deadline has passed", async () => {
    const orderId = await createPaidOrder();
    await makeOverdue(orderId);

    await expireOrders();

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(saved.paymentStatus).toBe("paid");
    expect(await stockOf("prd_lamp")).toBe(9);
  });
});

describe("processOutbox", () => {
  it("sends pending confirmation emails", async () => {
    const orderId = await createPaidOrder();

    await processOutbox();

    const event = await prisma.outboxEvent.findFirstOrThrow({ where: { orderId } });
    expect(event.status).toBe("sent");
    expect(event.attempts).toBe(1);
    expect(event.processedAt).not.toBeNull();
  });

  it("schedules a retry when the email fails", async () => {
    const orderId = await createPaidOrder();
    process.env.EMAIL_FAILURE_RATE = "1";

    await processOutbox();

    const event = await prisma.outboxEvent.findFirstOrThrow({ where: { orderId } });
    expect(event.status).toBe("pending");
    expect(event.attempts).toBe(1);
    expect(event.lastError).not.toBeNull();
    expect(event.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());

    // The order stays paid: an email failure never affects the payment
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.paymentStatus).toBe("paid");
  });

  it("gives up after 5 failed attempts", async () => {
    const orderId = await createPaidOrder();
    await prisma.outboxEvent.updateMany({
      where: { orderId },
      data: { attempts: 4, nextAttemptAt: new Date(Date.now() - 1000) },
    });
    process.env.EMAIL_FAILURE_RATE = "1";

    await processOutbox();

    const event = await prisma.outboxEvent.findFirstOrThrow({ where: { orderId } });
    expect(event.status).toBe("failed");
    expect(event.attempts).toBe(5);
  });
});