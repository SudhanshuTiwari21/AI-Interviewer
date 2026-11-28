import { INTERVIEW_PRICE_INR, INTERVIEW_PRICE_USD } from "@/lib/plan-access";
import type { PaymentRegion } from "@/lib/payments/region-types";

export function interviewPriceForRegion(
  region: PaymentRegion,
  pricePerInterviewInr = INTERVIEW_PRICE_INR,
): { amount: number; currency: "INR" | "USD" } {
  if (region === "IN") {
    return { amount: pricePerInterviewInr, currency: "INR" };
  }
  return { amount: INTERVIEW_PRICE_USD, currency: "USD" };
}

/** Rough INR→USD for coaching when no USD rate is configured on the coach. */
export function coachingAmountUsdFromInr(amountInr: number): number {
  const rate = Number(
    typeof process !== "undefined" ? process.env.NEXT_PUBLIC_COACHING_INR_PER_USD || process.env.COACHING_INR_PER_USD || "83" : "83",
  );
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 83;
  return Math.max(1, Math.round(amountInr / safeRate));
}
