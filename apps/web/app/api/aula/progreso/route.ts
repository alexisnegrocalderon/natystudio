import { getActiveEnrollment, getLessonDetail, setLessonCompleted } from "@naty/api/services/aula";
import { getAulaViewer } from "@/lib/aula-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Marca o desmarca una lección como completada. Sólo para alumnas con acceso. */
export async function POST(req: Request): Promise<Response> {
  const viewer = await getAulaViewer();
  if (!viewer) return Response.json({ error: "Inicia sesión." }, { status: 401 });
  // La administradora está de visita: no tiene inscripción y no deja avance.
  if (viewer.kind !== "student") return Response.json({ ok: true, preview: true });

  const body = (await req.json().catch(() => null)) as {
    courseId?: number;
    lessonId?: number;
    completed?: boolean;
  } | null;
  if (!body || !Number.isInteger(body.courseId) || !Number.isInteger(body.lessonId)) {
    return Response.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  const enrollment = await getActiveEnrollment(viewer.customerId, body.courseId!);
  if (!enrollment) return Response.json({ error: "Sin acceso a este curso." }, { status: 403 });

  const lesson = await getLessonDetail(body.courseId!, body.lessonId!, false);
  if (!lesson) return Response.json({ error: "La lección no existe." }, { status: 404 });

  await setLessonCompleted(enrollment.id, body.lessonId!, body.completed !== false);
  return Response.json({ ok: true });
}
