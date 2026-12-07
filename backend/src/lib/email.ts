// Simulated email provider. Fails randomly so the retry logic can be seen working.
export async function sendEmail(to: string, subject: string, body: unknown) {
  await new Promise((resolve) => setTimeout(resolve, 100)); // network delay

  const failureRate = Number(process.env.EMAIL_FAILURE_RATE ?? 0.3);
  if (Math.random() < failureRate) {
    throw new Error("Simulated email provider error");
  }

  console.log(`[email] Sent "${subject}" to ${to}`, body);
}
