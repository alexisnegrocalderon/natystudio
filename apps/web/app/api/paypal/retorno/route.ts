import { completePayPalPurchase } from "@naty/api/services/course-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PayPal devuelve aquí a la persona después de aprobar el pago (`?p=<referencia>&token=<orden>`).
 * Se cobra la orden y se la lleva a la página de resultado. Si algo falla, el aviso de PayPal (webhook)
 * o el cron terminan el trabajo: el resultado real siempre se lee de la base, no de esta URL.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const publicId = url.searchParams.get("p") ?? "";
  const orderId = url.searchParams.get("token") ?? "";

  if (publicId && orderId) {
    try {
      await completePayPalPurchase(publicId, orderId);
    } catch (error) {
      console.error("[paypal] no se pudo cobrar al volver:", error);
    }
  }
  return Response.redirect(new URL(`/curso/pago?p=${encodeURIComponent(publicId)}`, url), 303);
}
