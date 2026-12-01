import { notFound, redirect } from "next/navigation";
import {
  getActiveEnrollment,
  getCourseBySlug,
  getCourseOutline,
  type AulaViewer,
  type CourseOutline,
} from "@naty/api/services/aula";
import type { Course, Enrollment } from "@naty/api/db";
import { getAulaViewer } from "@/lib/aula-session";

export type CourseAccess = {
  viewer: AulaViewer;
  course: Course;
  enrollment: Enrollment | null;
  outline: CourseOutline;
  /** Primera lección publicada aún sin completar: la que toca. */
  nextLessonId: number | null;
  /** En ruta guiada una alumna no salta lecciones: las que van después de la actual quedan bloqueadas. */
  lockedLessonIds: Set<number>;
};

/** Resuelve quién mira un curso y qué puede ver. Sin acceso, vuelve al portal. */
export async function resolveCourseAccess(slug: string): Promise<CourseAccess> {
  const viewer = await getAulaViewer();
  if (!viewer) redirect("/aula");

  const course = await getCourseBySlug(slug);
  if (!course) notFound();

  let enrollment: Enrollment | null = null;
  if (viewer.kind === "student") {
    enrollment = await getActiveEnrollment(viewer.customerId, course.id);
    if (!enrollment) redirect("/aula");
  }

  const isAdmin = viewer.kind === "admin";
  const outline = await getCourseOutline(course, enrollment?.id ?? null, isAdmin);
  const ordered = outline.modules
    .flatMap(module => module.lessons)
    .filter(lesson => lesson.published);
  const next = ordered.find(lesson => !lesson.completed) ?? null;

  const locked = new Set<number>();
  if (!isAdmin && course.pathMode === "guided" && next) {
    const nextIndex = ordered.findIndex(lesson => lesson.id === next.id);
    ordered.slice(nextIndex + 1).forEach(lesson => locked.add(lesson.id));
  }

  return {
    viewer,
    course,
    enrollment,
    outline,
    nextLessonId: next?.id ?? null,
    lockedLessonIds: locked,
  };
}
