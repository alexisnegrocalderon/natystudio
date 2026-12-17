import { cookies, headers } from "next/headers";
import { PRICING_REGION_COOKIE, resolvePricingRegion, type PricingRegion } from "@naty/shared";

/**
 * Región de precios de la visita actual. Vercel agrega `x-vercel-ip-country` a cada petición;
 * la cookie existe sólo si la persona eligió su país a mano. Leer esto vuelve dinámica la página.
 */
export async function getPricingRegion(): Promise<PricingRegion> {
  const [headerList, cookieStore] = await Promise.all([headers(), cookies()]);
  return resolvePricingRegion({
    override: cookieStore.get(PRICING_REGION_COOKIE)?.value,
    country: headerList.get("x-vercel-ip-country"),
  });
}
