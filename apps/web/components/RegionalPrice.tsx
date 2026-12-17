"use client";

import { useEffect, useState } from "react";
import { isPricingRegion, type PricingRegion } from "@naty/shared";
import { coursePriceLabel } from "@/lib/course-price";

/**
 * Precio del curso según el país, para páginas estáticas (la portada) que no pueden leer el país en el
 * servidor. Hasta saber la región muestra un guion, para no enseñar un precio equivocado.
 */
export function RegionalPrice({
  priceClp,
  priceUsdCents,
}: {
  priceClp: number;
  priceUsdCents: number;
}) {
  const [region, setRegion] = useState<PricingRegion | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/region")
      .then(response => response.json())
      .then((data: { region?: unknown }) => {
        if (!cancelled) setRegion(isPricingRegion(data.region) ? data.region : "cl");
      })
      .catch(() => !cancelled && setRegion("cl"));
    return () => {
      cancelled = true;
    };
  }, []);

  if (region === null) return <>—</>;
  return <>{coursePriceLabel({ priceClp, priceUsdCents }, region) ?? "Consulta el valor"}</>;
}
