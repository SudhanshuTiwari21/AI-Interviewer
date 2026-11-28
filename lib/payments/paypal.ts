import "server-only";

type PayPalMode = "sandbox" | "live";

function getMode(): PayPalMode {
  const mode = (process.env.PAYPAL_MODE || "sandbox").trim().toLowerCase();
  return mode === "live" ? "live" : "sandbox";
}

function apiBase() {
  return getMode() === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

function getClientId() {
  const v =
    process.env.PAYPAL_CLIENT_ID || process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  if (!v) throw new Error("PAYPAL_CLIENT_ID is missing.");
  return v;
}

function getClientSecret() {
  const v = process.env.PAYPAL_CLIENT_SECRET;
  if (!v) throw new Error("PAYPAL_CLIENT_SECRET is missing.");
  return v;
}

export function publicPayPalClientId() {
  return (
    process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID ||
    process.env.PAYPAL_CLIENT_ID ||
    ""
  );
}

let cachedToken: { value: string; expiresAt: number } | null = null;

export async function getPayPalAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return cachedToken.value;
  }
  const auth = Buffer.from(
    `${getClientId()}:${getClientSecret()}`,
  ).toString("base64");
  const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal auth failed: ${res.status} ${text}`);
  }
  const data = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return data.access_token;
}

async function paypalFetch<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const token = await getPayPalAccessToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers,
    body:
      init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal API ${path} failed: ${res.status} ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function createPayPalOrder(args: {
  amount: number;
  currency: "USD";
  description: string;
  customId: string;
  softDescriptor?: string;
}) {
  const value = args.amount.toFixed(2);
  return paypalFetch<{ id: string; status: string }>(
    "/v2/checkout/orders",
    {
      method: "POST",
      json: {
        intent: "CAPTURE",
        purchase_units: [
          {
            amount: {
              currency_code: args.currency,
              value,
            },
            description: args.description,
            custom_id: args.customId,
            soft_descriptor: args.softDescriptor ?? "SELECTWISE",
          },
        ],
        application_context: {
          shipping_preference: "NO_SHIPPING",
          user_action: "PAY_NOW",
          brand_name: "SelectWise",
        },
      },
    },
  );
}

export async function capturePayPalOrder(orderId: string) {
  return paypalFetch<{
    id: string;
    status: string;
    purchase_units?: Array<{
      payments?: {
        captures?: Array<{ id: string; status: string; amount?: { value: string; currency_code: string } }>;
      };
    }>;
  }>(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    json: {},
  });
}

export async function getPayPalOrder(orderId: string) {
  return paypalFetch<{
    id: string;
    status: string;
    purchase_units?: Array<{
      amount?: { value: string; currency_code: string };
      custom_id?: string;
      payments?: {
        captures?: Array<{ id: string; status: string }>;
      };
    }>;
  }>(`/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
    method: "GET",
  });
}

/**
 * Verify PayPal webhook signature via PayPal's verify-webhook-signature API.
 */
export async function verifyPayPalWebhook(args: {
  transmissionId: string;
  timestamp: string;
  webhookId: string;
  eventBody: unknown;
  certUrl: string;
  authAlgo: string;
  transmissionSig: string;
}): Promise<boolean> {
  try {
    const result = await paypalFetch<{ verification_status: string }>(
      "/v1/notifications/verify-webhook-signature",
      {
        method: "POST",
        json: {
          transmission_id: args.transmissionId,
          transmission_time: args.timestamp,
          cert_url: args.certUrl,
          auth_algo: args.authAlgo,
          transmission_sig: args.transmissionSig,
          webhook_id: args.webhookId,
          webhook_event: args.eventBody,
        },
      },
    );
    return result.verification_status === "SUCCESS";
  } catch (err) {
    console.error("[paypal/webhook-verify]", err);
    return false;
  }
}
