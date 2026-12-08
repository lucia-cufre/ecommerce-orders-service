// Simulated payment provider for refunds. Set REFUND_FAILURE_RATE to see failures.
export async function sendRefund(orderId: string, amountMinor: number) {
  await new Promise((resolve) => setTimeout(resolve, 100)); // network delay

  const failureRate = Number(process.env.REFUND_FAILURE_RATE ?? 0);
  if (Math.random() < failureRate) {
    throw new Error("Simulated refund provider error");
  }

  console.log(`[refund] Refunded ${amountMinor} for order ${orderId}`);
}