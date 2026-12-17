import { cancelPayPalPurchase } from "@naty/api/services/course-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** La persona cerró PayPal sin pagar: se descarta el intento y vuelve al curso. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const publicId = url.searchParams.get("p") ?? "";
  if (publicId) {
    try {
      await cancelPayPalPurchase(publicId);
    } catch (error) {
      console.error("[paypal] no se pudo cancelar el intento:", error);
    }
  }
  return Response.redirect(new URL("/curso", url), 303);
}
