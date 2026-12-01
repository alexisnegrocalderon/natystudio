import { CheckCircle2, Circle, Lock, PlayCircle } from "lucide-react";
import Link from "next/link";
import { signedVideoUrl } from "@naty/api/services/bunny";
import { resolveCourseAccess } from "@/lib/aula-access";

export const dynamic = "force-dynamic";

export default async function CourseOutlinePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { viewer, course, outline, nextLessonId, lockedLessonIds } =
    await resolveCourseAccess(slug);
  const isAdmin = viewer.kind === "admin";
  const percent = outline.total > 0 ? Math.round((outline.completed / outline.total) * 100) : 0;
  const welcomeUrl = course.welcomeVideoId ? signedVideoUrl(course.welcomeVideoId) : null;

  return (
    <section className="section-wrap" style={{ padding: "3rem 0 5rem" }}>
      <p style={{ margin: "0 0 1rem" }}>
        <Link href="/aula">← Mis cursos</Link>
      </p>

      {isAdmin ? (
        <div className="notice" style={{ marginBottom: "1.4rem" }}>
          <p style={{ margin: 0 }}>
            <strong>Vista de administradora.</strong> Los borradores aparecen marcados y las alumnas
            no los ven.
          </p>
        </div>
      ) : null}

      <div className="section-heading reveal-up" style={{ marginBottom: "1.6rem" }}>
        <p className="eyebrow">Curso</p>
        <h1 style={{ fontSize: "clamp(2rem, 4vw, 3.2rem)" }}>{course.title}</h1>
        <p>{course.shortDescription}</p>
        {!isAdmin ? (
          <p style={{ fontSize: ".9rem" }}>
            {outline.completed} de {outline.total} lecciones · {percent}%
          </p>
        ) : null}
      </div>

      {welcomeUrl ? (
        <div
          style={{
            position: "relative",
            paddingTop: "56.25%",
            marginBottom: "2rem",
            borderRadius: "14px",
            overflow: "hidden",
          }}
        >
          <iframe
            src={welcomeUrl}
            title="Bienvenida"
            loading="lazy"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          />
        </div>
      ) : null}

      {outline.modules.length === 0 ? (
        <div className="empty-slots">El contenido de este curso aún no está publicado.</div>
      ) : (
        <div className="stack" style={{ gap: "1.6rem" }}>
          {outline.modules.map((module, moduleIndex) => (
            <article className="panel" key={module.id}>
              <p className="eyebrow">Módulo {moduleIndex + 1}</p>
              <h2 style={{ margin: "0 0 .4rem" }}>{module.title}</h2>
              {module.description ? <p>{module.description}</p> : null}

              <ul
                style={{
                  listStyle: "none",
                  margin: "1rem 0 0",
                  padding: 0,
                  display: "grid",
                  gap: ".35rem",
                }}
              >
                {module.lessons.map(lesson => {
                  const locked = lockedLessonIds.has(lesson.id);
                  const isNext = lesson.id === nextLessonId && !isAdmin;
                  const Icon = locked
                    ? Lock
                    : lesson.completed
                      ? CheckCircle2
                      : isNext
                        ? PlayCircle
                        : Circle;
                  const label = (
                    <>
                      <Icon size={18} aria-hidden="true" style={{ flex: "none" }} />
                      <span>
                        {lesson.title}
                        {!lesson.published ? (
                          <small style={{ opacity: 0.7 }}> · borrador</small>
                        ) : null}
                        {isNext ? <small style={{ opacity: 0.7 }}> · te toca</small> : null}
                        {lesson.summary ? (
                          <small style={{ display: "block", opacity: 0.7, fontWeight: 400 }}>
                            {lesson.summary}
                          </small>
                        ) : null}
                      </span>
                    </>
                  );
                  const rowStyle = {
                    display: "flex",
                    gap: ".7rem",
                    alignItems: "flex-start",
                    padding: ".6rem .2rem",
                  } as const;
                  return (
                    <li key={lesson.id}>
                      {locked ? (
                        <span style={{ ...rowStyle, opacity: 0.5 }}>{label}</span>
                      ) : (
                        <Link href={`/aula/${course.slug}/${lesson.id}`} style={rowStyle}>
                          {label}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
