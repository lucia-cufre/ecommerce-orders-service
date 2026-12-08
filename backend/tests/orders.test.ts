import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { ALICE, createOrder, resetDatabase, SEAN, stockOf } from "./helpers";

beforeEach(resetDatabase);

describe("POST /orders", () => {
  it("creates an order with its totals and a 10-minute payment window", async () => {
    const res = await createOrder(ALICE, [{ productId: "prd_lamp", quantity: 1 }]);

    expect(res.status).toBe(201);
    expect(res.body.subtotalMinor).toBe(2999);
    expect(res.body.vatMinor).toBe(600); // 20% of 2999, rounded
    expect(res.body.totalMinor).toBe(3599);
    expect(res.body.paymentStatus).toBe("pending");

    const windowMs =
      new Date(res.body.expiresAt).getTime() - new Date(res.body.createdAt).getTime();
    expect(windowMs).toBeGreaterThanOrEqual(10 * 60 * 1000 - 1000);
    expect(windowMs).toBeLessThanOrEqual(10 * 60 * 1000 + 1000);
  });

  it("reserves the stock", async () => {
    await createOrder(ALICE, [{ productId: "prd_lamp", quantity: 3 }]);

    expect(await stockOf("prd_lamp")).toBe(7);
  });

  it("rejects an order when there isn't enough stock", async () => {
    const res = await createOrder(ALICE, [{ productId: "prd_monitor", quantity: 3 }]);

    expect(res.status).toBe(409);
    expect(await stockOf("prd_monitor")).toBe(2);
    expect(await prisma.order.count()).toBe(0);
  });

  it("rolls back the whole order if one product is out of stock", async () => {
    const res = await createOrder(ALICE, [
      { productId: "prd_lamp", quantity: 1 },
      { productId: "prd_monitor", quantity: 3 },
    ]);

    expect(res.status).toBe(409);
    // The lamp's stock was decremented before the monitor failed, and must be back
    expect(await stockOf("prd_lamp")).toBe(10);
    expect(await prisma.order.count()).toBe(0);
  });

  it("allows backorders when selling out of stock is allowed", async () => {
    const res = await createOrder(ALICE, [{ productId: "prd_chair", quantity: 1 }]);

    expect(res.status).toBe(201);
    expect(await stockOf("prd_chair")).toBe(-1);
  });

  it("returns 404 for an unknown customer", async () => {
    const res = await createOrder("nobody@example.com");

    expect(res.status).toBe(404);
  });

  it("returns 400 when the same product appears twice", async () => {
    const res = await createOrder(ALICE, [
      { productId: "prd_lamp", quantity: 1 },
      { productId: "prd_lamp", quantity: 2 },
    ]);

    expect(res.status).toBe(400);
  });
});

describe("customer order views", () => {
  it("lists only the customer's own orders", async () => {
    const alice = await createOrder(ALICE);
    await createOrder(SEAN);

    const res = await request(app).get("/orders").query({ email: ALICE });

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe(alice.body.id);
  });

  it("returns 404 when a customer asks for another customer's order", async () => {
    const alice = await createOrder(ALICE);

    const res = await request(app).get(`/orders/${alice.body.id}`).query({ email: SEAN });

    expect(res.status).toBe(404);
  });
});