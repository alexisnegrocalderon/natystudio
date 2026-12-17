import { paypalEnabled } from "@naty/api/env";
import { handlePayPalEvent } from "@naty/api/services/course-payments";
import { verifyPayPalWebhook } from "@naty/api/services/paypal";

// El driver `pg` necesita un socket TCP real, que no existe en el runtime Edge.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook de PayPal. Mismas reglas que el de Mercado Pago: se valida la firma antes de tocar nada, el cuerpo
 * no es la fuente de verdad (el estado real se relee de la API) y todo es idempotente. Responde 500 ante un
 * fallo transitorio para que PayPal reintente.
 */
export async function POST(req: Request): Promise<Response> {
  if (!paypalEnabled) return Response.json({ ok: true, ignored: true }, { status: 200 });

  const raw = await req.text();
  if (!(await verifyPayPalWebhook(req.headers, raw))) {
    return Response.json({ error: "Firma inválida" }, { status: 401 });
  }

  try {
    const result = await handlePayPalEvent(JSON.parse(raw));
    return Response.json({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("[webhook paypal] error procesando el aviso:", error);
    return Response.json({ error: "Error interno" }, { status: 500 });
  }
}
