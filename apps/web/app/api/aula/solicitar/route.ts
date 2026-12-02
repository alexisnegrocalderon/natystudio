import { isRateLimited } from "@naty/api/services/rateLimit";
import { requestStudentLogin } from "@naty/api/services/student-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pide el enlace de ingreso. Responde lo mismo exista o no el correo. */
export async function POST(req: Request): Promise<Response> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocida";
  if (isRateLimited(`aula-solicitar:${ip}`, 8, 10 * 60_000)) {
    return Response.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
  }

  let email = "";
  try {
    const body = (await req.json()) as { email?: unknown };
    email = typeof body.email === "string" ? body.email : "";
  } catch {
    return Response.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: "Revisa tu correo electrónico." }, { status: 400 });
  }

  try {
    await requestStudentLogin(email);
  } catch (error) {
    // Un fallo interno no debe revelar nada: se registra y se responde igual.
    console.error("[aula] no se pudo generar el enlace de ingreso:", error);
  }
  return Response.json({ ok: true });
}
