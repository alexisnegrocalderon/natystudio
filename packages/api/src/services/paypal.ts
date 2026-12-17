import { ENV } from "../env";
import type { PaymentStatus } from "@naty/shared";

/**
 * PayPal (Orders v2) para cobrar el curso en dólares. La parte pura (montos, estados, validaciones)
 * va arriba y se prueba sin red; las llamadas a la API, abajo.
 */

/* ------------------------------------------------------------ puras --- */

/** Centavos → "397.00", el formato decimal con punto que exige PayPal. */
export function usdValue(cents: number): string {
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

/** "397.00" → 39700. Devuelve null si no es un monto válido. */
export function usdCentsFromValue(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export type PayPalCapture = {
  id: string;
  status: string;
  amount?: { currency_code?: string; value?: string };
  custom_id?: string;
};

export type PayPalOrder = {
  id: string;
  status: string;
  purchase_units?: Array<{
    custom_id?: string;
    reference_id?: string;
    payments?: { captures?: PayPalCapture[] };
  }>;
  links?: Array<{ rel: string; href: string }>;
};

/** El estado de una captura de PayPal, en los estados de pago del sitio. */
export function mapPayPalCaptureStatus(status: string | undefined): PaymentStatus {
  switch (status) {
    case "COMPLETED":
      return "approved";
    case "DECLINED":
    case "FAILED":
      return "rejected";
    case "REFUNDED":
      return "refunded";
    // PENDING, PARTIALLY_REFUNDED y lo que no reconocemos no cambian el acceso: un pago a medias nunca lo quita.
    default:
      return "pending";
  }
}

/** La primera captura de una orden, si ya se cobró. */
export function firstCapture(order: PayPalOrder): PayPalCapture | null {
  return order.purchase_units?.[0]?.payments?.captures?.[0] ?? null;
}

/**
 * Sólo se da acceso si PayPal cobró exactamente lo esperado, en dólares. Evita que alguien pague menos
 * manipulando la orden o que un cobro en otra moneda abra el curso.
 */
export function captureMatches(capture: PayPalCapture | null, expectedUsdCents: number): boolean {
  if (!capture) return false;
  return (
    capture.amount?.currency_code === "USD" &&
    usdCentsFromValue(capture.amount.value) === expectedUsdCents
  );
}

/** Enlace al que se manda a la persona para que pague en PayPal. */
export function approvalUrl(order: PayPalOrder): string | null {
  const link =
    order.links?.find(l => l.rel === "payer-action") ?? order.links?.find(l => l.rel === "approve");
  return link?.href ?? null;
}

export function buildOrderBody(args: {
  amountUsdCents: number;
  publicId: string;
  description: string;
  returnUrl: string;
  cancelUrl: string;
}) {
  return {
    intent: "CAPTURE",
    purchase_units: [
      {
        reference_id: args.publicId,
        custom_id: args.publicId,
        description: args.description.slice(0, 120),
        amount: { currency_code: "USD", value: usdValue(args.amountUsdCents) },
      },
    ],
    payment_source: {
      paypal: {
        experience_context: {
          brand_name: "Naty Studio Academy",
          locale: "es-US",
          landing_page: "NO_PREFERENCE",
          shipping_preference: "NO_SHIPPING",
          user_action: "PAY_NOW",
          return_url: args.returnUrl,
          cancel_url: args.cancelUrl,
        },
      },
    },
  };
}

/* -------------------------------------------------------------- API --- */

const baseUrl = () =>
  ENV.paypal.env === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const basic = Buffer.from(`${ENV.paypal.clientId}:${ENV.paypal.clientSecret}`).toString("base64");
  const response = await fetch(`${baseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`PayPal rechazó las credenciales (${response.status}).`);
  const data = (await response.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function paypalFetch<T>(
  path: string,
  init: { method?: string; body?: unknown; requestId?: string } = {}
): Promise<{ status: number; data: T }> {
  const response = await fetch(`${baseUrl()}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      ...(init.requestId ? { "PayPal-Request-Id": init.requestId } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await response.json().catch(() => ({}))) as T;
  return { status: response.status, data };
}

export async function createPayPalOrder(
  args: Parameters<typeof buildOrderBody>[0]
): Promise<PayPalOrder> {
  const { status, data } = await paypalFetch<PayPalOrder>("/v2/checkout/orders", {
    method: "POST",
    body: buildOrderBody(args),
    requestId: `order-${args.publicId}`,
  });
  if (status >= 300) throw new Error(`PayPal no pudo crear la orden (${status}).`);
  return data;
}

export async function getPayPalOrder(orderId: string): Promise<PayPalOrder> {
  const { status, data } = await paypalFetch<PayPalOrder>(
    `/v2/checkout/orders/${encodeURIComponent(orderId)}`
  );
  if (status >= 300) throw new Error(`PayPal no encontró la orden (${status}).`);
  return data;
}

/** Cobra una orden ya aprobada por la compradora. Es idempotente: si ya estaba cobrada, devuelve la orden. */
export async function capturePayPalOrder(orderId: string): Promise<PayPalOrder> {
  const { status, data } = await paypalFetch<PayPalOrder & { details?: Array<{ issue?: string }> }>(
    `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
    { method: "POST", body: {}, requestId: `capture-${orderId}` }
  );
  if (status < 300) return data;
  if (data.details?.some(d => d.issue === "ORDER_ALREADY_CAPTURED")) return getPayPalOrder(orderId);
  throw new Error(`PayPal no pudo cobrar la orden (${status}).`);
}

export async function getPayPalCapture(
  captureId: string
): Promise<PayPalCapture & { supplementary_data?: { related_ids?: { order_id?: string } } }> {
  const { status, data } = await paypalFetch<PayPalCapture>(
    `/v2/payments/captures/${encodeURIComponent(captureId)}`
  );
  if (status >= 300) throw new Error(`PayPal no encontró la captura (${status}).`);
  return data;
}

/** Valida que un aviso venga realmente de PayPal. Sin PAYPAL_WEBHOOK_ID no se acepta ninguno. */
export async function verifyPayPalWebhook(headers: Headers, rawBody: string): Promise<boolean> {
  if (!ENV.paypal.webhookId) return false;
  try {
    const { status, data } = await paypalFetch<{ verification_status?: string }>(
      "/v1/notifications/verify-webhook-signature",
      {
        method: "POST",
        body: {
          auth_algo: headers.get("paypal-auth-algo"),
          cert_url: headers.get("paypal-cert-url"),
          transmission_id: headers.get("paypal-transmission-id"),
          transmission_sig: headers.get("paypal-transmission-sig"),
          transmission_time: headers.get("paypal-transmission-time"),
          webhook_id: ENV.paypal.webhookId,
          webhook_event: JSON.parse(rawBody),
        },
      }
    );
    return status < 300 && data.verification_status === "SUCCESS";
  } catch {
    return false;
  }
}
