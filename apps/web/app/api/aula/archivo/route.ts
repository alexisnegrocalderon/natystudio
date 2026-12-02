import { getActiveEnrollment, getFileWithCourse } from "@naty/api/services/aula";
import { signedFileUrl } from "@naty/api/services/bunny";
import { getAulaViewer } from "@/lib/aula-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Descarga de un PDF. El enlace firmado se genera en el momento del clic y dura
 * cinco minutos: copiarlo y compartirlo no sirve de nada pasado ese rato.
 */
export async function GET(req: Request): Promise<Response> {
  const origin = new URL(req.url).origin;
  const viewer = await getAulaViewer();
  if (!viewer) return Response.redirect(`${origin}/aula`, 303);

  const fileId = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(fileId) || fileId <= 0)
    return new Response("No encontrado", { status: 404 });

  const found = await getFileWithCourse(fileId);
  if (!found) return new Response("No encontrado", { status: 404 });

  if (viewer.kind === "student") {
    const enrollment = await getActiveEnrollment(viewer.customerId, found.courseId);
    if (!enrollment || !found.lesson.published) return new Response("Sin acceso", { status: 403 });
  }

  const url = signedFileUrl(found.file.path);
  if (!url) return new Response("Las descargas aún no están configuradas.", { status: 503 });

  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store" },
  });
}
