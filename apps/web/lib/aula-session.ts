import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, STUDENT_SESSION_COOKIE } from "@naty/shared";
import { verifySessionToken } from "@naty/api/auth/session";
import { studentFromSessionToken } from "@naty/api/services/student-auth";
import { isAdminUser, type AulaViewer } from "@naty/api/services/aula";

/**
 * Quién está mirando el aula. La administradora (sesión del panel) tiene
 * prioridad: ve el aula como la verían las alumnas, sin necesitar inscripción.
 * Para probar el ingreso real de una alumna, abre el sitio en una ventana privada.
 */
export async function getAulaViewer(): Promise<AulaViewer | null> {
  const jar = await cookies();

  const adminId = verifySessionToken(jar.get(ADMIN_SESSION_COOKIE)?.value);
  if (adminId !== null && (await isAdminUser(adminId))) return { kind: "admin" };

  const student = await studentFromSessionToken(jar.get(STUDENT_SESSION_COOKIE)?.value);
  return student ? { kind: "student", customerId: student.id, name: student.name } : null;
}
