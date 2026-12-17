import { formatClp, formatUsd, type PricingRegion } from "@naty/shared";

/** Precio a mostrar según la región; null si el curso no se vende en esa moneda. */
export function coursePriceLabel(
  course: { priceClp: number; priceUsdCents: number },
  region: PricingRegion
): string | null {
  if (region === "cl") return course.priceClp > 0 ? formatClp(course.priceClp) : null;
  return course.priceUsdCents > 0 ? formatUsd(course.priceUsdCents) : null;
}
