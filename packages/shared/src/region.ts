/**
 * Qué oferta ve cada visita según su país:
 * - "cl": Chile, precio en pesos y Mercado Pago.
 * - "us": EE.UU., curso online en dólares y práctica presencial en Miami.
 * - "intl": cualquier otro país, sólo el curso online en dólares.
 */
export const PRICING_REGIONS = ["cl", "us", "intl"] as const;
export type PricingRegion = (typeof PRICING_REGIONS)[number];

export const PRICING_REGION_LABEL: Record<PricingRegion, string> = {
  cl: "Chile (CLP)",
  us: "Estados Unidos (USD)",
  intl: "Otro país (USD)",
};

/** Nombre de la cookie con la región que la visita eligió a mano. */
export const PRICING_REGION_COOKIE = "region";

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

/** La elección manual gana sobre el país detectado. */
export function resolvePricingRegion(args: {
  override?: string | null;
  country?: string | null;
}): PricingRegion {
  if (isPricingRegion(args.override)) return args.override;
  return pricingRegionFromCountry(args.country);
}
