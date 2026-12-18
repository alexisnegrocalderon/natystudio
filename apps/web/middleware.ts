import { NextResponse, type NextRequest } from "next/server";
import { pricingRegionFromCountry } from "@naty/shared";

/**
 * La portada depende del país: Chile ve la oferta de atención presencial; el resto del mundo ve el curso
 * online en dólares. La dirección no cambia (es un rewrite) y ambas páginas siguen siendo estáticas.
 * Los buscadores y las vistas previas de redes sociales reciben siempre la portada de Chile, que es la
 * que debe indexarse (Google rastrea desde EE. UU. y de otro modo vería sólo el curso).
 */
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|lighthouse|pagespeed/i;

export function middleware(request: NextRequest) {
  const userAgent = request.headers.get("user-agent") ?? "";
  if (BOT.test(userAgent)) return NextResponse.next();

  const region = pricingRegionFromCountry(request.headers.get("x-vercel-ip-country"));
  if (region === "cl") return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/internacional";
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/"] };
