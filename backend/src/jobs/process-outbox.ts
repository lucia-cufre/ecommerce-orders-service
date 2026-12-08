import { sendEmail } from "../lib/email";
import { prisma } from "../lib/prisma";

const BATCH_SIZE = 10;
const MAX_ATTEMPTS = 5;
const BACKOFF_MINUTES = [1, 2, 4, 8, 16]; // wait before each retry

type OrderConfirmationPayload = { to: string; orderId: string };

// Sends pending confirmation emails, retrying with exponential backoff.
export async function processOutbox() {
  await prisma.$transaction(
    async (tx) => {
      // Lock a batch of due events. SKIP LOCKED: if another worker is processing
      // some rows, this one skips them instead of waiting or sending duplicates.
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM outbox_events
        WHERE status = 'pending' AND next_attempt_at <= (now() AT TIME ZONE 'UTC')
        ORDER BY created_at
        LIMIT ${BATCH_SIZE}
        FOR UPDATE SKIP LOCKED
      `;
      if (rows.length === 0) return;

      const events = await tx.outboxEvent.findMany({
        where: { id: { in: rows.map((row) => row.id) } },
      });

      for (const event of events) {
        const payload = event.payload as OrderConfirmationPayload;

        try {
          await sendEmail(
            payload.to,
            `Order confirmation ${payload.orderId}`,
            payload,
          );

          await tx.outboxEvent.update({
            where: { id: event.id },
            data: {
              status: "sent",
              attempts: { increment: 1 },
              processedAt: new Date(),
            },
          });
        } catch (error) {
          const attempts = event.attempts + 1;
          const message =
            error instanceof Error ? error.message : String(error);
          const giveUp = attempts >= MAX_ATTEMPTS;
          const waitMinutes = BACKOFF_MINUTES[attempts - 1] ?? 16;

          await tx.outboxEvent.update({
            where: { id: event.id },
            data: {
              attempts,
              lastError: message,
              status: giveUp ? "failed" : "pending",
              nextAttemptAt: new Date(Date.now() + waitMinutes * 60_000),
              processedAt: giveUp ? new Date() : null,
            },
          });

          console.warn(
            `[outbox] Email for order ${payload.orderId} failed (attempt ${attempts}/${MAX_ATTEMPTS})` +
              (giveUp ? ", giving up" : `, retrying in ${waitMinutes} min`),
          );
        }
      }
    },
    { timeout: 30_000 },
  );
}
