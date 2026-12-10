import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { processRefunds } from "../src/jobs/process-refunds";
import { prisma } from "../src/lib/prisma";
import { ALICE, createOrder, createPaidOrder, resetDatabase, stockOf } from "./helpers";

beforeEach(async () => {
  await resetDatabase();
  process.env.REFUND_FAILURE_RATE = "0";
});

function requestRefund(orderId: string) {
  return request(app).post(`/orders/${orderId}/refund`).query({ email: ALICE });
}

function management(orderId: string, action: "approve" | "reject" | "retry") {
  return request(app).post(`/management/orders/${orderId}/refund/${action}`);
}

async function stateOf(orderId: string) {
  return prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { refund: true },
  });
}

describe("refunds", () => {
  it("refunds an order: request, approve, process", async () => {
    const orderId = await createPaidOrder();
    expect(await stockOf("prd_lamp")).toBe(9);

    expect((await requestRefund(orderId)).status).toBe(200);
    expect((await stateOf(orderId)).paymentStatus).toBe("refund_pending");

    expect((await management(orderId, "approve")).status).toBe(200);
    expect((await stateOf(orderId)).refund?.status).toBe("approved");

    await processRefunds();

    const order = await stateOf(orderId);
    expect(order.refund?.status).toBe("succeeded");
    expect(order.paymentStatus).toBe("refunded");
    expect(order.orderStatus).toBe("refunded");
    expect(order.refundedAt).not.toBeNull();
    expect(await stockOf("prd_lamp")).toBe(10);
  });

  it("rejects a second refund request", async () => {
    const orderId = await createPaidOrder();
    await requestRefund(orderId);

    expect((await requestRefund(orderId)).status).toBe(409);
  });

  it("rejects a refund request for an unpaid order", async () => {
    const order = await createOrder();

    expect((await requestRefund(order.body.id)).status).toBe(409);
  });

  it("keeps the order paid when management rejects the refund", async () => {
    const orderId = await createPaidOrder();
    await requestRefund(orderId);

    expect((await management(orderId, "reject")).status).toBe(200);

    const order = await stateOf(orderId);
    expect(order.refund?.status).toBe("rejected");
    expect(order.paymentStatus).toBe("paid");

    // A rejected refund is final: the customer can't request it again
    const details = await request(app).get(`/orders/${orderId}`).query({ email: ALICE });
    expect(details.body.availableActions).toEqual([]);
    expect((await requestRefund(orderId)).status).toBe(409);
  });

  it("lets management retry a refund the provider couldn't process", async () => {
    const orderId = await createPaidOrder();
    await requestRefund(orderId);
    await management(orderId, "approve");

    process.env.REFUND_FAILURE_RATE = "1";
    await processRefunds();

    let order = await stateOf(orderId);
    expect(order.refund?.status).toBe("failed");
    expect(order.paymentStatus).toBe("paid");
    expect(await stockOf("prd_lamp")).toBe(9);

    process.env.REFUND_FAILURE_RATE = "0";
    expect((await management(orderId, "retry")).status).toBe(200);
    await processRefunds();

    order = await stateOf(orderId);
    expect(order.refund?.status).toBe("succeeded");
    expect(order.paymentStatus).toBe("refunded");
  });

  it("only retries refunds that failed", async () => {
    const orderId = await createPaidOrder();
    await requestRefund(orderId);

    expect((await management(orderId, "retry")).status).toBe(409);
  });
});