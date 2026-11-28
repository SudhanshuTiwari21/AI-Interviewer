import "server-only";

import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { fail, ok } from "@/lib/api/response";
import { verifyPayPalWebhook } from "@/lib/payments/paypal";

export const runtime = "nodejs";

type PayPalWebhookEvent = {
  id?: string;
  event_type?: string;
  resource?: {
    id?: string;
    status?: string;
    supplementary_data?: {
      related_ids?: { order_id?: string };
    };
    custom_id?: string;
  };
};

export async function POST(req: Request) {
  const rawBody = await req.text();
  let event: PayPalWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PayPalWebhookEvent;
  } catch {
    return fail("validation_error", "Invalid JSON body", 400);
  }

  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (webhookId) {
    const transmissionId = req.headers.get("paypal-transmission-id") ?? "";
    const timestamp = req.headers.get("paypal-transmission-time") ?? "";
    const certUrl = req.headers.get("paypal-cert-url") ?? "";
    const authAlgo = req.headers.get("paypal-auth-algo") ?? "";
    const transmissionSig = req.headers.get("paypal-transmission-sig") ?? "";
    const valid = await verifyPayPalWebhook({
      transmissionId,
      timestamp,
      webhookId,
      eventBody: event,
      certUrl,
      authAlgo,
      transmissionSig,
    });
    if (!valid) {
      return fail("validation_error", "Invalid PayPal webhook signature.", 400);
    }
  }

  const eventId = event.id ?? `paypal-${Date.now()}`;
  const eventType = event.event_type ?? "unknown";

  try {
    await db.insert(schema.paypalWebhookEvents).values({
      eventId,
      eventType,
      payload: event as Record<string, unknown>,
      processingStatus: "received",
    });
  } catch {
    // Unique conflict → already processed
    return ok({ received: true, duplicate: true });
  }

  try {
    if (
      eventType === "PAYMENT.CAPTURE.COMPLETED" ||
      eventType === "CHECKOUT.ORDER.APPROVED"
    ) {
      const orderId =
        event.resource?.supplementary_data?.related_ids?.order_id ??
        (eventType === "CHECKOUT.ORDER.APPROVED" ? event.resource?.id : null);
      const captureId =
        eventType === "PAYMENT.CAPTURE.COMPLETED"
          ? event.resource?.id
          : null;

      if (orderId) {
        const rows = await db
          .select()
          .from(schema.paymentTransactions)
          .where(eq(schema.paymentTransactions.paypalOrderId, orderId))
          .limit(1);
        const tx = rows[0];
        if (tx && tx.status !== "paid") {
          await db
            .update(schema.paymentTransactions)
            .set({
              status: "paid",
              paypalCaptureId: captureId ?? tx.paypalCaptureId,
              updatedAt: new Date(),
            })
            .where(eq(schema.paymentTransactions.id, tx.id));
        } else if (tx && captureId && !tx.paypalCaptureId) {
          await db
            .update(schema.paymentTransactions)
            .set({
              paypalCaptureId: captureId,
              updatedAt: new Date(),
            })
            .where(eq(schema.paymentTransactions.id, tx.id));
        }
      }
    }

    await db
      .update(schema.paypalWebhookEvents)
      .set({
        processingStatus: "processed",
        processedAt: new Date(),
      })
      .where(eq(schema.paypalWebhookEvents.eventId, eventId));

    return ok({ received: true });
  } catch (err) {
    console.error("[payments/paypal/webhook]", err);
    await db
      .update(schema.paypalWebhookEvents)
      .set({
        processingStatus: "failed",
        processedAt: new Date(),
        errorMessage: err instanceof Error ? err.message : "unknown",
      })
      .where(eq(schema.paypalWebhookEvents.eventId, eventId));
    return fail("internal_error", "Webhook processing failed.", 500);
  }
}
