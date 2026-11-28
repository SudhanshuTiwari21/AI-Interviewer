import "server-only";

import { ok } from "@/lib/api/response";
import { getAdminSettings } from "@/lib/admin-settings";
import { resolvePaymentContext } from "@/lib/payments/region";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const timezone = url.searchParams.get("tz");
  const settings = await getAdminSettings();
  const ctx = resolvePaymentContext(req, {
    timezone,
    pricePerInterviewInr: settings.pricePerInterviewInr,
  });

  return ok({
    country: ctx.country,
    region: ctx.region,
    provider: ctx.provider,
    interview: ctx.interview,
  });
}
