/**
 * Eventos de conversión hacia Meta Pixel, Google Analytics y Google Ads. Cada pieza se carga sólo si
 * su ID está configurado en Vercel (ver Analytics.tsx), así que sin IDs estas llamadas no hacen nada.
 */

export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
export const GADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "";
/** Etiqueta de la conversión "reserva" y "compra del curso" en Google Ads (la parte después de la barra). */
const GADS_BOOKING_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_BOOKING_LABEL ?? "";
const GADS_PURCHASE_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL ?? "";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export type TrackEvent =
  | { name: "booking_started" }
  | { name: "lead" }
  | { name: "booking_completed" }
  | { name: "whatsapp_click"; place: string }
  | { name: "course_purchase"; value: number; currency: "CLP" | "USD"; id: string };

function conversion(label: string, extra: Record<string, unknown> = {}) {
  if (GADS_ID && label)
    window.gtag?.("event", "conversion", { send_to: `${GADS_ID}/${label}`, ...extra });
}

export function track(event: TrackEvent): void {
  if (typeof window === "undefined") return;
  try {
    switch (event.name) {
      case "booking_started":
        window.fbq?.("trackCustom", "StartBooking");
        window.gtag?.("event", "begin_booking");
        break;
      case "lead":
        window.fbq?.("track", "Lead");
        window.gtag?.("event", "generate_lead");
        break;
      case "booking_completed":
        window.fbq?.("track", "Schedule");
        window.gtag?.("event", "schedule");
        conversion(GADS_BOOKING_LABEL);
        break;
      case "whatsapp_click":
        window.fbq?.("track", "Contact", { place: event.place });
        window.gtag?.("event", "contact", { method: "whatsapp", place: event.place });
        break;
      case "course_purchase":
        window.fbq?.("track", "Purchase", { value: event.value, currency: event.currency });
        window.gtag?.("event", "purchase", {
          transaction_id: event.id,
          value: event.value,
          currency: event.currency,
        });
        conversion(GADS_PURCHASE_LABEL, {
          value: event.value,
          currency: event.currency,
          transaction_id: event.id,
        });
        break;
    }
  } catch {
    // Un bloqueador de anuncios no debe romper la reserva.
  }
}
