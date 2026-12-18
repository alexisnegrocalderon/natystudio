"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/** Avisa a la publicidad una compra aprobada del curso, una sola vez por pago (aunque se recargue la página). */
export function PurchaseTracker({
  id,
  value,
  currency,
}: {
  id: string;
  value: number;
  currency: "CLP" | "USD";
}) {
  useEffect(() => {
    const key = `naty_purchase_${id}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Sin almacenamiento se avisa igual: es mejor un duplicado que perder la venta.
    }
    track({ name: "course_purchase", id, value, currency });
  }, [id, value, currency]);
  return null;
}
