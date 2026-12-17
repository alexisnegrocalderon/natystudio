import { formatClp, formatUsd } from "@naty/shared";

/** Lo que entró por una venta: los cursos cobrados con PayPal están en dólares, el resto en pesos. */
export function formatSaleAmount(sale: {
  currency: string;
  usdCents: number;
  netClp: number;
}): string {
  return sale.currency === "USD" ? formatUsd(sale.usdCents) : formatClp(sale.netClp);
}
