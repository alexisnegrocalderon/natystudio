import { NextResponse, type NextRequest } from "next/server";
import { isPricingRegion, PRICING_REGION_COOKIE, resolvePricingRegion } from "@naty/shared";

/**
 * GET /api/region → { region } de la visita.
 * Cambia a mano la región de precios: /api/region?set=us&next=/curso.
 * `next` sólo acepta rutas internas, para que nadie use esto como redirección abierta.
 */
export function GET(request: NextRequest) {
  const set = request.nextUrl.searchParams.get("set");

  // Sin `set`: sólo informa la región, para las páginas estáticas que muestran el precio en el navegador.
  if (set === null) {
    const region = resolvePricingRegion({
      override: request.cookies.get(PRICING_REGION_COOKIE)?.value,
      country: request.headers.get("x-vercel-ip-country"),
    });
    return NextResponse.json({ region }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const nextParam = request.nextUrl.searchParams.get("next") ?? "/curso";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/curso";

  const response = NextResponse.redirect(new URL(next, request.url), 303);
  if (set === "auto") {
    response.cookies.delete(PRICING_REGION_COOKIE);
  } else if (isPricingRegion(set)) {
    response.cookies.set(PRICING_REGION_COOKIE, set, {
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
      sameSite: "lax",
      httpOnly: true,
    });
  }
  return response;
}
