"use client";

import { useEffect, useState } from "react";
import { INTERVIEW_PRICE_INR } from "@/lib/plan-access";
import { fetchPaymentRegion } from "@/lib/payments/client";
import { formatCurrency } from "@/lib/utils";

export function InterviewPriceLabel({
  prefix = "Flat ",
  suffix = " per interview",
}: Readonly<{ prefix?: string; suffix?: string }>) {
  const [label, setLabel] = useState(
    `${prefix}${formatCurrency(INTERVIEW_PRICE_INR, "INR")}${suffix}`,
  );

  useEffect(() => {
    void fetchPaymentRegion().then((region) => {
      if (!region) return;
      setLabel(
        `${prefix}${formatCurrency(region.interview.amount, region.interview.currency)}${suffix}`,
      );
    });
  }, [prefix, suffix]);

  return <>{label}</>;
}
