import "server-only";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db/client";
import { fail, ok } from "@/lib/api/response";
import { getSessionFromCookie } from "@/lib/auth/session";
import { suspendResponseIfNeeded } from "@/lib/auth/account-status";
import { findUserById } from "@/lib/auth/verification-service";
import { capturePayPalOrder } from "@/lib/payments/paypal";

export const runtime = "nodejs";

const Body = z.object({
  paypalOrderId: z.string().min(1),
  transactionId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  const session = await getSessionFromCookie();
  if (!session) return fail("invalid_credentials", "Please sign in first.", 401);
  const user = await findUserById(session.sub);
  if (!user) return fail("invalid_credentials", "Please sign in first.", 401);
  const suspended = suspendResponseIfNeeded(user);
  if (suspended) return suspended;

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return fail("validation_error", "Invalid JSON body", 400);
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return fail(
      "validation_error",
      parsed.error.issues[0]?.message ?? "Invalid input",
      400,
    );
  }
  const body = parsed.data;

  const where = body.transactionId
    ? and(
        eq(schema.paymentTransactions.id, body.transactionId),
        eq(schema.paymentTransactions.userId, user.id),
      )
    : and(
        eq(schema.paymentTransactions.paypalOrderId, body.paypalOrderId),
        eq(schema.paymentTransactions.userId, user.id),
      );

  const rows = await db
    .select()
    .from(schema.paymentTransactions)
    .where(where)
    .limit(1);
  const tx = rows[0];
  if (!tx) return fail("user_not_found", "Payment transaction not found.", 404);
  if (tx.provider !== "paypal") {
    return fail("validation_error", "Transaction is not a PayPal payment.", 400);
  }
  if (tx.paypalOrderId && tx.paypalOrderId !== body.paypalOrderId) {
    return fail("validation_error", "PayPal order mismatch.", 400);
  }

  if (tx.status === "paid" && tx.paypalCaptureId) {
    return ok({
      verified: true,
      transaction: {
        id: tx.id,
        productType: tx.productType,
        amountInr: tx.amountInr,
        currency: tx.currency,
        referenceId: tx.referenceId,
        paypalOrderId: tx.paypalOrderId,
        paypalCaptureId: tx.paypalCaptureId,
      },
    });
  }

  try {
    const capture = await capturePayPalOrder(body.paypalOrderId);
    const captureId =
      capture.purchase_units?.[0]?.payments?.captures?.[0]?.id ?? null;
    const status = capture.status;
    const captureStatus =
      capture.purchase_units?.[0]?.payments?.captures?.[0]?.status;

    const paid =
      status === "COMPLETED" ||
      captureStatus === "COMPLETED" ||
      captureStatus === "PENDING";

    if (!paid || !captureId) {
      return fail(
        "validation_error",
        "PayPal payment was not completed.",
        400,
      );
    }

    await db
      .update(schema.paymentTransactions)
      .set({
        status: "paid",
        paypalOrderId: body.paypalOrderId,
        paypalCaptureId: captureId,
        updatedAt: new Date(),
      })
      .where(eq(schema.paymentTransactions.id, tx.id));

    return ok({
      verified: true,
      transaction: {
        id: tx.id,
        productType: tx.productType,
        amountInr: tx.amountInr,
        currency: tx.currency,
        referenceId: tx.referenceId,
        paypalOrderId: body.paypalOrderId,
        paypalCaptureId: captureId,
      },
    });
  } catch (err) {
    console.error("[payments/paypal/capture]", err);
    return fail("internal_error", "Failed to capture PayPal payment.", 500);
  }
}
