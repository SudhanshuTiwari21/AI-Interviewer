import "server-only";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db/client";
import { fail, ok } from "@/lib/api/response";
import { getSessionFromCookie } from "@/lib/auth/session";
import { suspendResponseIfNeeded } from "@/lib/auth/account-status";
import { findUserById } from "@/lib/auth/verification-service";
import { getAdminSettings } from "@/lib/admin-settings";
import { INTERVIEW_PRICE_USD } from "@/lib/plan-access";
import {
  createPayPalOrder,
  publicPayPalClientId,
} from "@/lib/payments/paypal";
import { coachingAmountUsdFromInr } from "@/lib/payments/pricing";
import { resolvePaymentContext } from "@/lib/payments/region";
import {
  acquireCoachingSlotHold,
  verifyActiveCoachingSlotHold,
} from "@/lib/server/coaching-slot-holds";

export const runtime = "nodejs";

const Body = z.object({
  productType: z.enum(["interview", "coaching"]),
  /** Expected major units in USD for coaching; ignored for interview (server sets $19). */
  amountUsd: z.number().int().positive().optional(),
  /** Coach INR rate — used to derive/validate USD for coaching. */
  amountInr: z.number().int().positive().optional(),
  referenceId: z.string().optional(),
  timezone: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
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
  const payload = parsed.data;

  const settings = await getAdminSettings();
  const ctx = resolvePaymentContext(req, {
    timezone: payload.timezone,
    pricePerInterviewInr: settings.pricePerInterviewInr,
  });
  if (ctx.provider !== "paypal") {
    return fail(
      "validation_error",
      "PayPal checkout is only available for international customers. Use Razorpay in India.",
      400,
    );
  }

  if (payload.productType === "coaching") {
    const coachId =
      typeof payload.metadata?.coachId === "string"
        ? payload.metadata.coachId.trim()
        : "";
    const startsAtRaw =
      typeof payload.metadata?.startsAt === "string"
        ? payload.metadata.startsAt.trim()
        : "";
    if (!coachId || !startsAtRaw || Number.isNaN(Date.parse(startsAtRaw))) {
      return fail(
        "validation_error",
        "Coaching checkout requires coachId and startsAt in metadata.",
        400,
      );
    }
    const startsAt = new Date(startsAtRaw);
    if (startsAt.getTime() <= Date.now()) {
      return fail("validation_error", "Please select a future slot.", 400);
    }
    const holdCheck = await verifyActiveCoachingSlotHold(
      user.id,
      coachId,
      startsAt,
    );
    if (holdCheck === "booked") {
      return fail("validation_error", "This slot is no longer available.", 409);
    }
    if (holdCheck === "held_by_other") {
      return fail(
        "validation_error",
        "Another candidate is reserving this slot. Pick another time.",
        409,
      );
    }
    if (holdCheck === "missing") {
      const acquired = await acquireCoachingSlotHold(
        user.id,
        coachId,
        startsAt,
      );
      if (!acquired.ok) {
        const message =
          acquired.reason === "booked"
            ? "This slot is no longer available."
            : "Another candidate is reserving this slot. Pick another time.";
        return fail("validation_error", message, 409);
      }
    } else {
      await acquireCoachingSlotHold(user.id, coachId, startsAt);
    }
  }

  let amountUsd: number;
  if (payload.productType === "interview") {
    amountUsd = INTERVIEW_PRICE_USD;
  } else {
    const inr = payload.amountInr;
    if (!inr) {
      return fail(
        "validation_error",
        "Coaching checkout requires amountInr to derive USD pricing.",
        400,
      );
    }
    amountUsd = coachingAmountUsdFromInr(inr);
    if (payload.amountUsd != null && payload.amountUsd !== amountUsd) {
      return fail(
        "validation_error",
        `Coaching price is $${amountUsd}. Refresh the page and try again.`,
        400,
      );
    }
  }

  try {
    const [tx] = await db
      .insert(schema.paymentTransactions)
      .values({
        userId: user.id,
        productType: payload.productType,
        referenceId: payload.referenceId ?? null,
        amountInr: amountUsd,
        currency: "USD",
        status: "created",
        provider: "paypal",
        razorpayOrderId: null,
        paypalOrderId: null,
        metadata: {
          ...(payload.metadata ?? {}),
          region: ctx.region,
          country: ctx.country,
        } as Record<string, unknown>,
      })
      .returning({
        id: schema.paymentTransactions.id,
      });

    if (!tx?.id) {
      return fail("internal_error", "Failed to create payment transaction.", 500);
    }

    const order = await createPayPalOrder({
      amount: amountUsd,
      currency: "USD",
      description:
        payload.productType === "interview"
          ? "SelectWise interview"
          : "SelectWise coaching session",
      customId: tx.id,
    });

    await db
      .update(schema.paymentTransactions)
      .set({
        paypalOrderId: order.id,
        updatedAt: new Date(),
      })
      .where(eq(schema.paymentTransactions.id, tx.id));

    return ok({
      order: {
        id: order.id,
        amount: amountUsd,
        currency: "USD",
      },
      transactionId: tx.id,
      paypalClientId: publicPayPalClientId(),
      user: {
        name: user.name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("[payments/paypal/order]", err);
    return fail("internal_error", "Failed to create PayPal order.", 500);
  }
}
