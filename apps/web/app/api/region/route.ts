import { NextResponse, type NextRequest } from "next/server";
import { pricingRegionFromCountry } from "@naty/shared";

/** GET /api/region → { region } de la visita, según su país. Lo usan las páginas estáticas (la portada). */
export function GET(request: NextRequest) {
  const region = pricingRegionFromCountry(request.headers.get("x-vercel-ip-country"));
  return NextResponse.json({ region }, { headers: { "Cache-Control": "private, no-store" } });
}
