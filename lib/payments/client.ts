import type { PaymentProvider, PaymentRegion } from "@/lib/payments/region-types";

export async function ensureRazorpayScriptLoaded() {
  if (globalThis.window === undefined) return false;
  if (globalThis.window.Razorpay) return true;
  return await new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function ensurePayPalScriptLoaded(clientId: string) {
  if (globalThis.window === undefined) return false;
  if (!clientId) return false;
  const src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
  const w = globalThis.window as Window & {
    paypal?: {
      Buttons: (config: Record<string, unknown>) => {
        render: (el: HTMLElement | string) => Promise<void>;
        close?: () => void;
      };
    };
  };
  if (w.paypal?.Buttons) return true;

  return await new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src^="https://www.paypal.com/sdk/js"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(!!w.paypal?.Buttons), {
        once: true,
      });
      existing.addEventListener("error", () => resolve(false), { once: true });
      // Already loaded
      if (w.paypal?.Buttons) resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(!!w.paypal?.Buttons);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export type PaymentRegionResponse = {
  ok: boolean;
  country: string | null;
  region: PaymentRegion;
  provider: PaymentProvider;
  interview: { amount: number; currency: "INR" | "USD" };
};

export async function fetchPaymentRegion(): Promise<PaymentRegionResponse | null> {
  try {
    const tz =
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "";
    const qs = tz ? `?tz=${encodeURIComponent(tz)}` : "";
    const res = await fetch(`/api/payments/region${qs}`, { cache: "no-store" });
    const data = (await res.json()) as PaymentRegionResponse;
    if (!data?.ok) return null;
    return data;
  } catch {
    return null;
  }
}

export function clientTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

/**
 * Open PayPal Buttons in a temporary overlay; resolves when payment is captured or cancelled.
 */
export async function openPayPalCheckout(args: {
  clientId: string;
  orderId: string;
  onApprove: (orderId: string) => Promise<void>;
}): Promise<"paid" | "cancelled" | "error"> {
  const ready = await ensurePayPalScriptLoaded(args.clientId);
  const w = globalThis.window as Window & {
    paypal?: {
      Buttons: (config: Record<string, unknown>) => {
        render: (el: HTMLElement | string) => Promise<void>;
        close?: () => void;
      };
    };
  };
  if (!ready || !w.paypal?.Buttons) return "error";

  return await new Promise<"paid" | "cancelled" | "error">((resolve) => {
    const overlay = document.createElement("div");
    overlay.setAttribute(
      "style",
      "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,0.45);padding:16px;",
    );
    const panel = document.createElement("div");
    panel.setAttribute(
      "style",
      "width:100%;max-width:420px;background:#fff;border-radius:16px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,0.2);",
    );
    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
        <div>
          <p style="margin:0;font-size:15px;font-weight:600;color:#0f172a;">Pay with PayPal</p>
          <p style="margin:4px 0 0;font-size:12px;color:#64748b;">Complete payment to continue.</p>
        </div>
        <button type="button" data-paypal-cancel style="border:0;background:transparent;color:#64748b;font-size:13px;cursor:pointer;">Cancel</button>
      </div>
      <div data-paypal-buttons></div>
    `;
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    let settled = false;
    const finish = (result: "paid" | "cancelled" | "error") => {
      if (settled) return;
      settled = true;
      overlay.remove();
      resolve(result);
    };

    panel
      .querySelector("[data-paypal-cancel]")
      ?.addEventListener("click", () => finish("cancelled"));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) finish("cancelled");
    });

    const mount = panel.querySelector("[data-paypal-buttons]") as HTMLElement;
    try {
      w.paypal!
        .Buttons({
          style: { layout: "vertical", color: "gold", shape: "rect", label: "paypal" },
          createOrder: () => Promise.resolve(args.orderId),
          onApprove: async () => {
            try {
              await args.onApprove(args.orderId);
              finish("paid");
            } catch {
              finish("error");
            }
          },
          onCancel: () => finish("cancelled"),
          onError: () => finish("error"),
        })
        .render(mount)
        .catch(() => finish("error"));
    } catch {
      finish("error");
    }
  });
}
