import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { createOrder, makeOverdue, pay, resetDatabase } from "./helpers";

beforeEach(resetDatabase);

describe("POST /orders/:id/payments", () => {
  it("records a failed attempt and keeps the order payable", async () => {
    const order = await createOrder();

    const res = await pay(order.body.id, false);

    expect(res.status).toBe(402);
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.body.id } });
    expect(saved.paymentStatus).toBe("pending");
    expect(await prisma.paymentAttempt.count({ where: { status: "failed" } })).toBe(1);
    expect(await prisma.outboxEvent.count()).toBe(0);
  });

  it("marks the order as paid and queues the confirmation email", async () => {
    const order = await createOrder();

    const res = await pay(order.body.id, true);

    expect(res.status).toBe(200);
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.body.id } });
    expect(saved.paymentStatus).toBe("paid");
    expect(saved.orderStatus).toBe("confirmed");
    expect(saved.paidAt).not.toBeNull();

    const customer = await prisma.customer.findUniqueOrThrow({ where: { id: "cus_alice" } });
    expect(customer.completedOrdersCount).toBe(1);

    // Saved in the same transaction as the payment (outbox pattern)
    const events = await prisma.outboxEvent.findMany({ where: { orderId: order.body.id } });
    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe("pending");
  });

  it("rejects a second payment of the same order", async () => {
    const order = await createOrder();
    await pay(order.body.id, true);

    const res = await pay(order.body.id, true);

    expect(res.status).toBe(409);
    expect(await prisma.outboxEvent.count()).toBe(1);
  });

  it("rejects a payment after the 10 minutes, even before the expiration job runs", async () => {
    const order = await createOrder();
    await makeOverdue(order.body.id);

    const res = await pay(order.body.id, true);

    expect(res.status).toBe(409);
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.body.id } });
    expect(saved.paymentStatus).toBe("pending");
  });
});