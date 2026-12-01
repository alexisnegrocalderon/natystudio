import { Download } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLessonDetail } from "@naty/api/services/aula";
import { signedVideoUrl } from "@naty/api/services/bunny";
import { resolveCourseAccess } from "@/lib/aula-access";
import { CompleteButton } from "./CompleteButton";

export const dynamic = "force-dynamic";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}) {
  const { slug, lessonId: rawLessonId } = await params;
  const lessonId = Number(rawLessonId);
  if (!Number.isInteger(lessonId)) notFound();

  const access = await resolveCourseAccess(slug);
  const { viewer, course, enrollment, outline, lockedLessonIds } = access;
  const isAdmin = viewer.kind === "admin";

  if (lockedLessonIds.has(lessonId)) redirect(`/aula/${course.slug}`);

  const detail = await getLessonDetail(course.id, lessonId, isAdmin);
  if (!detail) notFound();
  const { lesson, moduleTitle, files } = detail;

  const ordered = outline.modules
    .flatMap(module => module.lessons)
    .filter(item => isAdmin || item.published);
  const index = ordered.findIndex(item => item.id === lesson.id);
  const previous = index > 0 ? ordered[index - 1] : null;
  const next = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : null;
  const completed = ordered[index]?.completed ?? false;

  const videoUrl = lesson.videoId ? signedVideoUrl(lesson.videoId) : null;
  const paragraphs = lesson.content.split(/\n{2,}/).filter(Boolean);

  return (
    <section className="section-wrap" style={{ padding: "3rem 0 5rem", maxWidth: "860px" }}>
      <p style={{ margin: "0 0 1rem" }}>
        <Link href={`/aula/${course.slug}`}>← {course.title}</Link>
      </p>

      {isAdmin && !lesson.published ? (
        <div className="notice" style={{ marginBottom: "1.2rem" }}>
          <p style={{ margin: 0 }}>Esta lección está en borrador: las alumnas todavía no la ven.</p>
        </div>
      ) : null}

      <p className="eyebrow">{moduleTitle}</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 3.6vw, 2.8rem)", margin: "0 0 .6rem" }}>
        {lesson.title}
      </h1>
      {lesson.summary ? <p style={{ marginBottom: "1.6rem" }}>{lesson.summary}</p> : null}

      {lesson.videoId ? (
        videoUrl ? (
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
              src={videoUrl}
              title={lesson.title}
              loading="lazy"
              allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
            />
          </div>
        ) : (
          <div className="notice" style={{ marginBottom: "2rem" }}>
            <p style={{ margin: 0 }}>
              El video de esta lección no está disponible en este momento.
            </p>
          </div>
        )
      ) : null}

      {paragraphs.length > 0 ? (
        <div className="prose-body" style={{ marginBottom: "2rem" }}>
          {paragraphs.map((text, position) => (
            <p key={position} style={{ whiteSpace: "pre-line" }}>
              {text}
            </p>
          ))}
        </div>
      ) : null}

      {files.length > 0 ? (
        <div className="panel" style={{ marginBottom: "2rem" }}>
          <h2 style={{ margin: "0 0 .8rem", fontSize: "1.2rem" }}>Documentos de esta lección</h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: ".9rem" }}>
            {files.map(file => (
              <li key={file.id}>
                <a
                  href={`/api/aula/archivo?id=${file.id}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontWeight: 600 }}
                >
                  <Download
                    size={15}
                    style={{ display: "inline", marginRight: ".4rem" }}
                    aria-hidden="true"
                  />
                  {file.title}
                </a>
                {file.description ? (
                  <p style={{ margin: ".2rem 0 0", fontSize: ".88rem" }}>{file.description}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: ".8rem", alignItems: "center" }}>
        {previous ? (
          <Link className="ghost-link" href={`/aula/${course.slug}/${previous.id}`}>
            ← Anterior
          </Link>
        ) : null}
        {enrollment ? (
          <CompleteButton
            courseId={course.id}
            lessonId={lesson.id}
            completed={completed}
            nextHref={next ? `/aula/${course.slug}/${next.id}` : null}
          />
        ) : null}
        {next && (isAdmin || completed) ? (
          <Link className="ghost-link" href={`/aula/${course.slug}/${next.id}`}>
            Siguiente →
          </Link>
        ) : null}
      </div>
    </section>
  );
}
