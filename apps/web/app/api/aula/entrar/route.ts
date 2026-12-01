import { NextResponse } from "next/server";
import { STUDENT_SESSION_COOKIE } from "@naty/shared";
import { consumeLoginLink } from "@naty/api/services/student-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Canjea el enlace del correo. Va por POST (con botón en la página) y no por GET:
 * los antivirus y vistas previas de los correos abren los enlaces solos, y
 * gastarían el enlace de un solo uso antes de que la alumna lo toque.
 */
export async function POST(req: Request): Promise<NextResponse> {
  const form = await req.formData();
  const token = String(form.get("token") ?? "");
  const origin = new URL(req.url).origin;

  const session = await consumeLoginLink(token, req.headers.get("user-agent"));
  if (!session) return NextResponse.redirect(`${origin}/aula?error=enlace`, 303);

  const response = NextResponse.redirect(`${origin}/aula`, 303);
  response.cookies.set(STUDENT_SESSION_COOKIE, session.sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });
  return response;
}
