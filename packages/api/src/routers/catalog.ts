import { z } from "zod";
import { and, asc, eq, sql } from "drizzle-orm";
import { courseLessons, courseModules, courses, db, locations, services } from "../db";
import { publicProcedure, router } from "../trpc";

const publicLocationColumns = {
  id: locations.id,
  slug: locations.slug,
  name: locations.name,
  city: locations.city,
  region: locations.region,
  streetAddress: locations.streetAddress,
  latitude: locations.latitude,
  longitude: locations.longitude,
  whatsapp: locations.whatsapp,
  note: locations.note,
};

/** Sólo los campos que el sitio público necesita. */
const publicColumns = {
  id: services.id,
  slug: services.slug,
  name: services.name,
  shortDescription: services.shortDescription,
  longDescription: services.longDescription,
  kind: services.kind,
  durationMin: services.durationMin,
  priceClp: services.priceClp,
  depositPercent: services.depositPercent,
  imageUrl: services.imageUrl,
  metaTitle: services.metaTitle,
  metaDescription: services.metaDescription,
  updatedAt: services.updatedAt,
};

export const catalogRouter = router({
  /** Cursos publicados desde el panel (los que Naty marcó como visibles). */
  listCourses: publicProcedure.query(() =>
    db
      .select({
        id: courses.id,
        slug: courses.slug,
        title: courses.title,
        shortDescription: courses.shortDescription,
        priceClp: courses.priceClp,
        priceUsdCents: courses.priceUsdCents,
        accessMonths: courses.accessMonths,
        imageUrl: courses.imageUrl,
        moduleCount: sql<number>`(select count(*)::int from course_modules m where m.course_id = "courses"."id")`,
        lessonCount: sql<number>`(select count(*)::int from course_lessons l join course_modules m on m.id = l.module_id where m.course_id = "courses"."id" and l.published)`,
      })
      .from(courses)
      .where(eq(courses.active, true))
      .orderBy(asc(courses.sortOrder), asc(courses.id))
  ),

  listServices: publicProcedure
    .input(z.object({ kind: z.enum(["service", "course"]).optional() }).optional())
    .query(async ({ input }) => {
      const conditions = [eq(services.active, true)];
      if (input?.kind) conditions.push(eq(services.kind, input.kind));

      return db
        .select(publicColumns)
        .from(services)
        .where(and(...conditions))
        .orderBy(asc(services.sortOrder), asc(services.id));
    }),

  /** Temario público de un curso publicado: módulos y títulos de lecciones (nunca el contenido). */
  getCourseSyllabus: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ input }) => {
      const [course] = await db
        .select({
          id: courses.id,
          slug: courses.slug,
          title: courses.title,
          shortDescription: courses.shortDescription,
          longDescription: courses.longDescription,
          priceClp: courses.priceClp,
          priceUsdCents: courses.priceUsdCents,
          accessMonths: courses.accessMonths,
        })
        .from(courses)
        .where(and(eq(courses.slug, input.slug), eq(courses.active, true)))
        .limit(1);
      if (!course) return null;

      const modules = await db
        .select({
          id: courseModules.id,
          title: courseModules.title,
          description: courseModules.description,
        })
        .from(courseModules)
        .where(eq(courseModules.courseId, course.id))
        .orderBy(asc(courseModules.sortOrder), asc(courseModules.id));
      const lessons = await db
        .select({ moduleId: courseLessons.moduleId, title: courseLessons.title })
        .from(courseLessons)
        .innerJoin(courseModules, eq(courseLessons.moduleId, courseModules.id))
        .where(and(eq(courseModules.courseId, course.id), eq(courseLessons.published, true)))
        .orderBy(asc(courseLessons.sortOrder), asc(courseLessons.id));

      return {
        ...course,
        modules: modules
          .map(module => ({
            ...module,
            lessons: lessons.filter(l => l.moduleId === module.id).map(l => l.title),
          }))
          .filter(module => module.lessons.length > 0),
      };
    }),

  getService: publicProcedure.input(z.object({ slug: z.string() })).query(async ({ input }) => {
    const rows = await db
      .select(publicColumns)
      .from(services)
      .where(and(eq(services.slug, input.slug), eq(services.active, true)))
      .limit(1);

    return rows[0] ?? null;
  }),

  listLocations: publicProcedure.query(() =>
    db
      .select(publicLocationColumns)
      .from(locations)
      .where(eq(locations.active, true))
      .orderBy(asc(locations.sortOrder), asc(locations.id))
  ),
});
