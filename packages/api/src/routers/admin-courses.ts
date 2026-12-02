import { TRPCError } from "@trpc/server";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import {
  courseInputSchema,
  courseLessonFileInputSchema,
  courseLessonInputSchema,
  courseModuleInputSchema,
  enrollStudentInputSchema,
} from "@naty/shared";
import {
  db,
  courseLessonFiles,
  courseLessons,
  courseModules,
  coursePayments,
  courses,
  customers,
  enrollments,
} from "../db";
import { enrollCustomer, revokeEnrollment } from "../services/aula";
import { listLibraryVideos } from "../services/bunny";
import { revalidatePaths } from "../services/revalidate";
import { adminProcedure, router } from "../trpc";

const idInput = z.object({ id: z.number().int().positive() });

const COURSE_PAGES = ["/curso"];

/** Texto vacío del formulario → nulo en la base. */
const orNull = (value: string | undefined) => (value && value.length > 0 ? value : null);

/** Nuevo elemento al final de su lista: el orden lo cambia Naty después. */
async function nextSortOrder(table: "modules" | "lessons", parentId: number): Promise<number> {
  const rows =
    table === "modules"
      ? await db
          .select({ max: sql<number>`coalesce(max(${courseModules.sortOrder}), -1)::int` })
          .from(courseModules)
          .where(eq(courseModules.courseId, parentId))
      : await db
          .select({ max: sql<number>`coalesce(max(${courseLessons.sortOrder}), -1)::int` })
          .from(courseLessons)
          .where(eq(courseLessons.moduleId, parentId));
  return (rows[0]?.max ?? -1) + 1;
}

const modulesRouter = router({
  create: adminProcedure.input(courseModuleInputSchema).mutation(async ({ input }) => {
    const [course] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.id, input.courseId))
      .limit(1);
    if (!course) throw new TRPCError({ code: "NOT_FOUND", message: "El curso no existe." });

    const [created] = await db
      .insert(courseModules)
      .values({
        ...input,
        imageUrl: orNull(input.imageUrl),
        sortOrder: await nextSortOrder("modules", input.courseId),
      })
      .returning();
    return created;
  }),

  update: adminProcedure
    .input(idInput.extend({ data: courseModuleInputSchema.omit({ courseId: true }).partial() }))
    .mutation(async ({ input }) => {
      const { imageUrl, ...rest } = input.data;
      const [updated] = await db
        .update(courseModules)
        .set({ ...rest, ...(imageUrl !== undefined ? { imageUrl: orNull(imageUrl) } : {}) })
        .where(eq(courseModules.id, input.id))
        .returning();
      if (!updated) throw new TRPCError({ code: "NOT_FOUND", message: "El módulo no existe." });
      return updated;
    }),

  /** Borra el módulo con sus lecciones (el progreso de esas lecciones también). */
  delete: adminProcedure.input(idInput).mutation(async ({ input }) => {
    await db.delete(courseModules).where(eq(courseModules.id, input.id));
    return { ok: true as const };
  }),

  reorder: adminProcedure
    .input(z.object({ order: z.array(z.number().int().positive()).max(200) }))
    .mutation(async ({ input }) => {
      await db.transaction(async tx => {
        for (const [index, id] of input.order.entries()) {
          await tx.update(courseModules).set({ sortOrder: index }).where(eq(courseModules.id, id));
        }
      });
      return { ok: true as const };
    }),
});

const lessonsRouter = router({
  create: adminProcedure.input(courseLessonInputSchema).mutation(async ({ input }) => {
    const [parent] = await db
      .select({ id: courseModules.id })
      .from(courseModules)
      .where(eq(courseModules.id, input.moduleId))
      .limit(1);
    if (!parent) throw new TRPCError({ code: "NOT_FOUND", message: "El módulo no existe." });

    const [created] = await db
      .insert(courseLessons)
      .values({
        ...input,
        videoId: orNull(input.videoId),
        sortOrder: await nextSortOrder("lessons", input.moduleId),
      })
      .returning();
    return created;
  }),

  update: adminProcedure
    .input(idInput.extend({ data: courseLessonInputSchema.omit({ moduleId: true }).partial() }))
    .mutation(async ({ input }) => {
      const { videoId, ...rest } = input.data;
      const [updated] = await db
        .update(courseLessons)
        .set({
          ...rest,
          ...(videoId !== undefined ? { videoId: orNull(videoId) } : {}),
          updatedAt: new Date(),
        })
        .where(eq(courseLessons.id, input.id))
        .returning();
      if (!updated) throw new TRPCError({ code: "NOT_FOUND", message: "La lección no existe." });
      return updated;
    }),

  delete: adminProcedure.input(idInput).mutation(async ({ input }) => {
    await db.delete(courseLessons).where(eq(courseLessons.id, input.id));
    return { ok: true as const };
  }),

  reorder: adminProcedure
    .input(z.object({ order: z.array(z.number().int().positive()).max(500) }))
    .mutation(async ({ input }) => {
      await db.transaction(async tx => {
        for (const [index, id] of input.order.entries()) {
          await tx.update(courseLessons).set({ sortOrder: index }).where(eq(courseLessons.id, id));
        }
      });
      return { ok: true as const };
    }),
});

const filesRouter = router({
  create: adminProcedure.input(courseLessonFileInputSchema).mutation(async ({ input }) => {
    const rows = await db
      .select({ max: sql<number>`coalesce(max(${courseLessonFiles.sortOrder}), -1)::int` })
      .from(courseLessonFiles)
      .where(eq(courseLessonFiles.lessonId, input.lessonId));
    const [created] = await db
      .insert(courseLessonFiles)
      .values({ ...input, sortOrder: (rows[0]?.max ?? -1) + 1 })
      .returning();
    return created;
  }),

  delete: adminProcedure.input(idInput).mutation(async ({ input }) => {
    await db.delete(courseLessonFiles).where(eq(courseLessonFiles.id, input.id));
    return { ok: true as const };
  }),
});

export const adminCoursesRouter = router({
  list: adminProcedure.query(async () => {
    const rows = await db.select().from(courses).orderBy(asc(courses.sortOrder), asc(courses.id));
    const counts = await db
      .select({ courseId: enrollments.courseId, total: sql<number>`count(*)::int` })
      .from(enrollments)
      .groupBy(enrollments.courseId);
    const countByCourse = new Map(counts.map(row => [row.courseId, row.total]));
    return rows.map(course => ({ ...course, enrollmentCount: countByCourse.get(course.id) ?? 0 }));
  }),

  /** El curso con su contenido completo (módulos y lecciones, publicadas o no). */
  get: adminProcedure.input(idInput).query(async ({ input }) => {
    const [course] = await db.select().from(courses).where(eq(courses.id, input.id)).limit(1);
    if (!course) throw new TRPCError({ code: "NOT_FOUND", message: "El curso no existe." });

    const modules = await db
      .select()
      .from(courseModules)
      .where(eq(courseModules.courseId, course.id))
      .orderBy(asc(courseModules.sortOrder), asc(courseModules.id));
    const lessons = await db
      .select({ lesson: courseLessons })
      .from(courseLessons)
      .innerJoin(courseModules, eq(courseLessons.moduleId, courseModules.id))
      .where(eq(courseModules.courseId, course.id))
      .orderBy(asc(courseLessons.sortOrder), asc(courseLessons.id));

    const lessonIds = lessons.map(row => row.lesson.id);
    const files = lessonIds.length
      ? await db
          .select()
          .from(courseLessonFiles)
          .where(inArray(courseLessonFiles.lessonId, lessonIds))
          .orderBy(asc(courseLessonFiles.sortOrder), asc(courseLessonFiles.id))
      : [];

    return {
      course,
      modules: modules.map(module => ({
        ...module,
        lessons: lessons
          .filter(row => row.lesson.moduleId === module.id)
          .map(row => ({
            ...row.lesson,
            files: files.filter(file => file.lessonId === row.lesson.id),
          })),
      })),
    };
  }),

  create: adminProcedure.input(courseInputSchema).mutation(async ({ input }) => {
    const [created] = await db
      .insert(courses)
      .values({
        ...input,
        imageUrl: orNull(input.imageUrl),
        welcomeVideoId: orNull(input.welcomeVideoId),
      })
      .returning();
    await revalidatePaths(COURSE_PAGES);
    return created;
  }),

  update: adminProcedure
    .input(idInput.extend({ data: courseInputSchema.partial() }))
    .mutation(async ({ input }) => {
      const { imageUrl, welcomeVideoId, ...rest } = input.data;
      const [updated] = await db
        .update(courses)
        .set({
          ...rest,
          ...(imageUrl !== undefined ? { imageUrl: orNull(imageUrl) } : {}),
          ...(welcomeVideoId !== undefined ? { welcomeVideoId: orNull(welcomeVideoId) } : {}),
          updatedAt: new Date(),
        })
        .where(eq(courses.id, input.id))
        .returning();
      if (!updated) throw new TRPCError({ code: "NOT_FOUND", message: "El curso no existe." });
      await revalidatePaths(COURSE_PAGES);
      return updated;
    }),

  /** Las alumnas inscritas de un curso, para que Naty vea quién tiene acceso. */
  enrollments: adminProcedure
    .input(z.object({ courseId: z.number().int().positive() }))
    .query(({ input }) =>
      db
        .select({
          id: enrollments.id,
          status: enrollments.status,
          startsAt: enrollments.startsAt,
          expiresAt: enrollments.expiresAt,
          customerName: customers.name,
          customerEmail: customers.email,
        })
        .from(enrollments)
        .innerJoin(customers, eq(enrollments.customerId, customers.id))
        .where(eq(enrollments.courseId, input.courseId))
        .orderBy(desc(enrollments.createdAt))
    ),

  /** Inscribe a mano (regalos, pagos por transferencia, pruebas). Crea a la alumna si no existe. */
  enroll: adminProcedure.input(enrollStudentInputSchema).mutation(async ({ input }) => {
    try {
      const { created } = await enrollCustomer(input);
      return { created };
    } catch (error) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: error instanceof Error ? error.message : "No se pudo inscribir.",
      });
    }
  }),

  revoke: adminProcedure.input(idInput).mutation(async ({ input }) => {
    await revokeEnrollment(input.id);
    return { ok: true as const };
  }),

  /** Compras de un curso con su estado, para ver si algún pago quedó pendiente o fue devuelto. */
  purchases: adminProcedure.input(z.object({ courseId: z.number().int().positive() })).query(({ input }) =>
    db
      .select({
        id: coursePayments.id,
        status: coursePayments.status,
        amountClp: coursePayments.amountClp,
        feeClp: coursePayments.feeClp,
        createdAt: coursePayments.createdAt,
        customerName: customers.name,
        customerEmail: customers.email,
      })
      .from(coursePayments)
      .innerJoin(customers, eq(coursePayments.customerId, customers.id))
      .where(eq(coursePayments.courseId, input.courseId))
      .orderBy(desc(coursePayments.createdAt))
      .limit(100),
  ),

  /** Videos de la biblioteca de Bunny, para elegir el de cada lección. */
  bunnyVideos: adminProcedure.query(async () => {
    try {
      return { configured: true as const, videos: await listLibraryVideos() };
    } catch (error) {
      console.warn("[bunny] no se pudo listar la biblioteca:", error);
      return { configured: false as const, videos: [] };
    }
  }),

  modules: modulesRouter,
  lessons: lessonsRouter,
  files: filesRouter,
});
