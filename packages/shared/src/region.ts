/**
 * Qué oferta ve cada visita según su país:
 * - "cl": Chile, precio en pesos y Mercado Pago.
 * - "us": EE.UU., curso online en dólares y práctica presencial en Miami.
 * - "intl": cualquier otro país, sólo el curso online en dólares.
 */
export const PRICING_REGIONS = ["cl", "us", "intl"] as const;
export type PricingRegion = (typeof PRICING_REGIONS)[number];

export function isPricingRegion(value: unknown): value is PricingRegion {
  return typeof value === "string" && (PRICING_REGIONS as readonly string[]).includes(value);
}

/**
 * País ISO de dos letras → región. Sin país (desarrollo local, o el proveedor no lo sabe) se asume Chile:
 * es el mercado de siempre y quien está afuera puede cambiarlo a mano.
 */
export function pricingRegionFromCountry(country: string | null | undefined): PricingRegion {
  const code = country?.trim().toUpperCase();
  if (!code || code === "CL") return "cl";
  if (code === "US") return "us";
  return "intl";
}
