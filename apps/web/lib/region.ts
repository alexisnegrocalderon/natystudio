import { headers } from "next/headers";
import { pricingRegionFromCountry, type PricingRegion } from "@naty/shared";

/**
 * Región de precios de la visita actual, sólo por su país: Vercel agrega `x-vercel-ip-country` a cada
 * petición. No hay forma de elegirla a mano. Leer esto vuelve dinámica la página.
 */
export async function getPricingRegion(): Promise<PricingRegion> {
  const headerList = await headers();
  return pricingRegionFromCountry(headerList.get("x-vercel-ip-country"));
}
