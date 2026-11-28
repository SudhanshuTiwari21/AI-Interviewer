import "server-only";

import { INTERVIEW_PRICE_INR } from "@/lib/plan-access";
import { interviewPriceForRegion } from "@/lib/payments/pricing";
import type { PaymentProvider, PaymentRegion } from "@/lib/payments/region-types";

export type { PaymentProvider, PaymentRegion };

const INDIA_TIMEZONES = new Set(["Asia/Kolkata", "Asia/Calcutta"]);

function normalizeCountry(code: string | null | undefined): string | null {
  if (!code) return null;
  const c = code.trim().toUpperCase();
  if (!c || c === "XX" || c === "T1") return null;
  return c;
}

/**
 * Resolve buyer country from common CDN / edge headers.
 * Prefer Vercel / Cloudflare; fall back to timezone hint from the client.
 */
export function resolveCountryCode(
  req: Request,
  opts?: { timezone?: string | null },
): string | null {
  const override = process.env.PAYMENT_REGION_OVERRIDE?.trim().toUpperCase();
  if (override === "IN" || override === "INTL") {
    return override === "IN" ? "IN" : "US";
  }

  const headers = req.headers;
  const fromHeader = normalizeCountry(
    headers.get("x-vercel-ip-country") ||
      headers.get("cf-ipcountry") ||
      headers.get("x-country-code") ||
      headers.get("cloudfront-viewer-country"),
  );
  if (fromHeader) return fromHeader;

  const tz = opts?.timezone?.trim();
  if (tz && INDIA_TIMEZONES.has(tz)) return "IN";
  return null;
}

export function regionFromCountry(country: string | null): PaymentRegion {
  // Default India when unknown — existing Indian traffic stays on Razorpay.
  if (!country || country === "IN") return "IN";
  return "INTL";
}

export function providerForRegion(region: PaymentRegion): PaymentProvider {
  return region === "IN" ? "razorpay" : "paypal";
}

export function resolvePaymentContext(
  req: Request,
  opts?: { timezone?: string | null; pricePerInterviewInr?: number },
) {
  const country = resolveCountryCode(req, opts);
  const region = regionFromCountry(country);
  const provider = providerForRegion(region);
  const interview = interviewPriceForRegion(
    region,
    opts?.pricePerInterviewInr ?? INTERVIEW_PRICE_INR,
  );

  return {
    country,
    region,
    provider,
    interview,
  };
}
