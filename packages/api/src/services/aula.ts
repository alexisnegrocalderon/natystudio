import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  courseLessonFiles,
  courseLessons,
  courseModules,
  courses,
  customers,
  enrollments,
  lessonProgress,
  users,
  type Course,
  type Customer,
  type Db,
  type CourseLesson,
  type CourseLessonFile,
  type Enrollment,
} from "../db";
import { computeAccessExpiry, hasActiveAccess } from "./course-access";

export type AulaViewer =
  | { kind: "student"; customerId: number; name: string }
  /** Naty viendo el aula como la verían sus alumnas, sin inscripción propia. */
  | { kind: "admin" };

export type OutlineLesson = Pick<
  CourseLesson,
  "id" | "title" | "summary" | "videoId" | "published" | "moduleId"
> & {
  completed: boolean;
};
export type OutlineModule = {
  id: number;
  title: string;
  description: string;
  lessons: OutlineLesson[];
};
export type CourseOutline = {
  course: Course;
  modules: OutlineModule[];
  completed: number;
  total: number;
};

/** Los cursos a los que una alumna tiene acceso hoy, con su avance. */
export async function listStudentCourses(customerId: number) {
  const rows = await db
    .select({ enrollment: enrollments, course: courses })
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .where(eq(enrollments.customerId, customerId))
    .orderBy(asc(courses.sortOrder));

  const active = rows.filter(row => hasActiveAccess(row.enrollment));
  return Promise.all(
    active.map(async ({ enrollment, course }) => ({
      enrollment,
      course,
      ...(await progressFor(course.id, enrollment.id)),
    }))
  );
}

/** Todos los cursos, para la vista de administradora. */
export async function listAllCoursesForAdmin() {
  const rows = await db.select().from(courses).orderBy(asc(courses.sortOrder), asc(courses.id));
  return Promise.all(
    rows.map(async course => ({ course, ...(await progressFor(course.id, null)) }))
  );
}

async function progressFor(courseId: number, enrollmentId: number | null) {
  const [totalRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(courseLessons)
    .innerJoin(courseModules, eq(courseLessons.moduleId, courseModules.id))
    .where(and(eq(courseModules.courseId, courseId), eq(courseLessons.published, true)));

  let completed = 0;
  if (enrollmentId !== null) {
    const [doneRow] = await db
      .select({ done: sql<number>`count(*)::int` })
      .from(lessonProgress)
      .innerJoin(courseLessons, eq(lessonProgress.lessonId, courseLessons.id))
      .innerJoin(courseModules, eq(courseLessons.moduleId, courseModules.id))
      .where(
        and(
          eq(lessonProgress.enrollmentId, enrollmentId),
          eq(courseModules.courseId, courseId),
          eq(courseLessons.published, true),
          sql`${lessonProgress.completedAt} is not null`
        )
      );
    completed = doneRow?.done ?? 0;
  }
  return { completed, total: totalRow?.total ?? 0 };
}

export async function getCourseBySlug(slug: string): Promise<Course | null> {
  const [course] = await db.select().from(courses).where(eq(courses.slug, slug)).limit(1);
  return course ?? null;
}

/** La inscripción vigente de una alumna a un curso, o nulo si no tiene acceso. */
export async function getActiveEnrollment(
  customerId: number,
  courseId: number
): Promise<Enrollment | null> {
  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.customerId, customerId), eq(enrollments.courseId, courseId)))
    .limit(1);
  return enrollment && hasActiveAccess(enrollment) ? enrollment : null;
}

/**
 * Temario del curso. Las alumnas sólo ven lecciones publicadas; la
 * administradora ve también los borradores (marcados), para revisar antes de publicar.
 */
export async function getCourseOutline(
  course: Course,
  enrollmentId: number | null,
  includeDrafts: boolean
): Promise<CourseOutline> {
  const modules = await db
    .select()
    .from(courseModules)
    .where(eq(courseModules.courseId, course.id))
    .orderBy(asc(courseModules.sortOrder), asc(courseModules.id));

  const lessonRows = modules.length
    ? await db
        .select()
        .from(courseLessons)
        .where(
          inArray(
            courseLessons.moduleId,
            modules.map(module => module.id)
          )
        )
        .orderBy(asc(courseLessons.sortOrder), asc(courseLessons.id))
    : [];

  const doneIds = new Set<number>();
  if (enrollmentId !== null && lessonRows.length) {
    const done = await db
      .select({ lessonId: lessonProgress.lessonId })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.enrollmentId, enrollmentId),
          inArray(
            lessonProgress.lessonId,
            lessonRows.map(lesson => lesson.id)
          ),
          sql`${lessonProgress.completedAt} is not null`
        )
      );
    for (const row of done) doneIds.add(row.lessonId);
  }

  const outlineModules: OutlineModule[] = modules.map(module => ({
    id: module.id,
    title: module.title,
    description: module.description,
    lessons: lessonRows
      .filter(lesson => lesson.moduleId === module.id && (includeDrafts || lesson.published))
      .map(lesson => ({
        id: lesson.id,
        title: lesson.title,
        summary: lesson.summary,
        videoId: lesson.videoId,
        published: lesson.published,
        moduleId: lesson.moduleId,
        completed: doneIds.has(lesson.id),
      })),
  }));

  const visible = outlineModules
    .flatMap(module => module.lessons)
    .filter(lesson => lesson.published);
  return {
    course,
    modules: outlineModules.filter(module => module.lessons.length > 0 || includeDrafts),
    completed: visible.filter(lesson => lesson.completed).length,
    total: visible.length,
  };
}

export async function getLessonDetail(
  courseId: number,
  lessonId: number,
  includeDrafts: boolean
): Promise<{ lesson: CourseLesson; moduleTitle: string; files: CourseLessonFile[] } | null> {
  const [row] = await db
    .select({ lesson: courseLessons, moduleTitle: courseModules.title })
    .from(courseLessons)
    .innerJoin(courseModules, eq(courseLessons.moduleId, courseModules.id))
    .where(and(eq(courseLessons.id, lessonId), eq(courseModules.courseId, courseId)))
    .limit(1);
  if (!row || (!row.lesson.published && !includeDrafts)) return null;

  const files = await db
    .select()
    .from(courseLessonFiles)
    .where(eq(courseLessonFiles.lessonId, lessonId))
    .orderBy(asc(courseLessonFiles.sortOrder), asc(courseLessonFiles.id));
  return { lesson: row.lesson, moduleTitle: row.moduleTitle, files };
}

/** Una descarga sólo se firma si la alumna tiene acceso al curso al que pertenece el archivo. */
export async function getFileWithCourse(fileId: number) {
  const [row] = await db
    .select({ file: courseLessonFiles, lesson: courseLessons, courseId: courseModules.courseId })
    .from(courseLessonFiles)
    .innerJoin(courseLessons, eq(courseLessonFiles.lessonId, courseLessons.id))
    .innerJoin(courseModules, eq(courseLessons.moduleId, courseModules.id))
    .where(eq(courseLessonFiles.id, fileId))
    .limit(1);
  return row ?? null;
}

export async function setLessonCompleted(
  enrollmentId: number,
  lessonId: number,
  completed: boolean
): Promise<void> {
  const completedAt = completed ? new Date() : null;
  await db
    .insert(lessonProgress)
    .values({ enrollmentId, lessonId, completedAt })
    .onConflictDoUpdate({
      target: [lessonProgress.enrollmentId, lessonProgress.lessonId],
      set: { completedAt, updatedAt: new Date() },
    });
}

/** Cualquier conexión que sepa leer y escribir: la base misma o una transacción abierta. */
export type DbExecutor = Pick<Db, "select" | "insert" | "update">;

/** La clienta con ese correo, o una nueva si no existe. El correo manda: no se pisa su nombre. */
export async function findOrCreateCustomer(
  executor: DbExecutor,
  args: { email: string; name: string; phone?: string }
): Promise<Customer> {
  const email = args.email.trim().toLowerCase();
  const [existing] = await executor
    .select()
    .from(customers)
    .where(eq(customers.email, email))
    .limit(1);
  if (existing) return existing;

  const [created] = await executor
    .insert(customers)
    .values({ email, name: args.name.trim(), phone: args.phone?.trim() ?? "" })
    .returning();
  return created;
}

/**
 * Da (o renueva) el acceso de una clienta a un curso, con la vigencia que el curso tenga hoy.
 * Si ya estaba inscrita no duplica la fila: vuelve a activarla y cuenta el plazo desde ahora.
 */
export async function grantEnrollment(
  executor: DbExecutor,
  course: Pick<Course, "id" | "accessMonths">,
  customerId: number
): Promise<{ enrollment: Enrollment; created: boolean }> {
  const startsAt = new Date();
  const expiresAt = computeAccessExpiry(startsAt, course.accessMonths);

  const [existing] = await executor
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.courseId, course.id), eq(enrollments.customerId, customerId)))
    .limit(1);
  if (existing) {
    const [renewed] = await executor
      .update(enrollments)
      .set({ status: "active", startsAt, expiresAt })
      .where(eq(enrollments.id, existing.id))
      .returning();
    return { enrollment: renewed, created: false };
  }

  const [created] = await executor
    .insert(enrollments)
    .values({ courseId: course.id, customerId, startsAt, expiresAt })
    .returning();
  return { enrollment: created, created: true };
}

/** Inscripción manual desde el panel (regalos, transferencias, pruebas). El pago con tarjeta usa las piezas de arriba. */
export async function enrollCustomer(args: {
  courseId: number;
  email: string;
  name: string;
  phone?: string;
}): Promise<{ enrollment: Enrollment; created: boolean }> {
  const [course] = await db.select().from(courses).where(eq(courses.id, args.courseId)).limit(1);
  if (!course) throw new Error("El curso no existe.");

  return db.transaction(async tx => {
    const customer = await findOrCreateCustomer(tx, args);
    return grantEnrollment(tx, course, customer.id);
  });
}

export async function revokeEnrollment(
  enrollmentId: number,
  executor: DbExecutor = db
): Promise<void> {
  await executor
    .update(enrollments)
    .set({ status: "revoked" })
    .where(eq(enrollments.id, enrollmentId));
}

/** Cursos publicados, para la página pública. */
export async function listPublishedCourses(): Promise<Course[]> {
  return db
    .select()
    .from(courses)
    .where(eq(courses.active, true))
    .orderBy(asc(courses.sortOrder), desc(courses.id));
}

/** ¿Esta cuenta del panel es de administración? Las páginas del aula la usan para la vista previa. */
export async function isAdminUser(userId: number): Promise<boolean> {
  const [user] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return user?.role === "admin";
}
