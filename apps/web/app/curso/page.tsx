import { ArrowUpRight, GraduationCap, Users } from "lucide-react";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { RegionSwitcher } from "@/components/RegionSwitcher";
import { coursePageContent } from "@/content/natyContent";
import { api, safeQuery } from "@/lib/api-server";
import { coursePriceLabel } from "@/lib/course-price";
import { getPricingRegion } from "@/lib/region";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import { whatsappWithMessage } from "@/lib/site";

// La página depende del país de la visita (precio en CLP o USD), así que se arma en cada petición.
export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Curso para profesionales · Retiro de acrocordones",
  description:
    "Formación para profesionales de salud y estética sobre el retiro de acrocordones: técnica, criterios de atención y enfoque práctico. Déjanos tu interés.",
  path: "/curso",
});

export default async function CoursePage() {
  // Los cursos los publica Naty desde el panel (Cursos): cuando marca uno como
  // publicado aparece aquí sin tocar el código.
  const region = await getPricingRegion();
  const courses = await safeQuery(() => api.catalog.listCourses(), [], "catalog.listCourses");
  const syllabus = courses[0]
    ? await safeQuery(
        () => api.catalog.getCourseSyllabus({ slug: courses[0].slug }),
        null,
        "catalog.getCourseSyllabus"
      )
    : null;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Curso", path: "/curso" },
        ])}
      />

      <section className="section-wrap" style={{ padding: "4rem 0 3rem" }}>
        <div className="rose-block reveal-up">
          <p className="eyebrow">
            <GraduationCap size={16} aria-hidden="true" /> {coursePageContent.eyebrow}
          </p>
          <h1
            style={{
              maxWidth: "700px",
              fontSize: "clamp(2.6rem, 5vw, 4.8rem)",
              lineHeight: 0.94,
              margin: "0 0 1.3rem",
            }}
          >
            {coursePageContent.title}{" "}
            <em style={{ color: "#613044", fontStyle: "normal" }}>{coursePageContent.accent}</em>
          </h1>
          <p>{coursePageContent.description}</p>

          <div className="rose-detail-grid">
            <p>
              <span>Dirigido a</span>
              {coursePageContent.audience}
            </p>
            <p>
              <span>Modalidad</span>
              {coursePageContent.modality}
            </p>
          </div>

          <a
            className="primary-link"
            href={whatsappWithMessage(
              "Hola, me interesa recibir información sobre el curso para profesionales."
            )}
            target="_blank"
            rel="noreferrer"
          >
            {coursePageContent.action} <ArrowUpRight size={18} aria-hidden="true" />
          </a>
          <RegionSwitcher region={region} path="/curso" />
        </div>
      </section>

      {syllabus && syllabus.modules.length > 0 ? (
        <section className="section-wrap" style={{ paddingBottom: "3rem" }}>
          <div className="section-heading reveal-up" style={{ marginBottom: "2rem" }}>
            <p className="eyebrow">Temario</p>
            <h2>
              Lo que vas a <em>aprender.</em>
            </h2>
          </div>
          <div className="stack reveal-up delay-1" style={{ gap: ".8rem" }}>
            {syllabus.modules.map((module, index) => (
              <details className="panel" key={module.id}>
                <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                  Módulo {index + 1} · {module.title}{" "}
                  <small style={{ opacity: 0.7, fontWeight: 400 }}>
                    ({module.lessons.length} lecciones)
                  </small>
                </summary>
                {module.description ? (
                  <p style={{ margin: ".8rem 0 0" }}>{module.description}</p>
                ) : null}
                <ul
                  style={{
                    margin: ".8rem 0 0",
                    paddingLeft: "1.2rem",
                    display: "grid",
                    gap: ".3rem",
                  }}
                >
                  {module.lessons.map(title => (
                    <li key={title}>{title}</li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section-wrap" style={{ paddingBottom: "5rem" }}>
        {courses.length > 0 ? (
          <>
            <div className="section-heading reveal-up" style={{ marginBottom: "2.5rem" }}>
              <p className="eyebrow">Programas disponibles</p>
              <h2>
                Formación <em>abierta.</em>
              </h2>
            </div>
            <div className="card-grid reveal-up delay-1">
              {courses.map(course => (
                <article className="service-card" key={course.slug}>
                  <h3>{course.title}</h3>
                  <p>{course.shortDescription}</p>
                  <div className="service-meta">
                    <p>
                      <span>Valor</span>
                      <strong>{coursePriceLabel(course, region) ?? "Consulta el valor"}</strong>
                    </p>
                    <p>
                      <span>Acceso</span>
                      <strong>
                        {course.accessMonths === null
                          ? "De por vida"
                          : `${course.accessMonths} ${course.accessMonths === 1 ? "mes" : "meses"}`}
                      </strong>
                    </p>
                  </div>
                  <Link className="primary-link" href={`/curso/${course.slug}`}>
                    Ver el curso e inscribirme <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                  <a
                    className="text-link"
                    href={whatsappWithMessage(
                      `Hola, tengo una consulta sobre el curso "${course.title}".`
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Tengo una duda
                  </a>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div
            className="panel reveal-up"
            style={{ display: "grid", gap: "1rem", justifyItems: "start" }}
          >
            <span className="badge-soft">
              <Users size={13} aria-hidden="true" /> En preparación
            </span>
            <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.75, maxWidth: "560px" }}>
              {coursePageContent.note}
            </p>
            <a
              className="text-link"
              href={whatsappWithMessage(
                "Hola, quiero que me avisen cuando abran los cupos del curso."
              )}
              target="_blank"
              rel="noreferrer"
            >
              Avísenme cuando abran los cupos <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        )}
        <p style={{ marginTop: "2.4rem", color: "var(--muted)" }}>
          ¿Ya compraste el curso?{" "}
          <Link className="text-link" href="/aula">
            Entra a tu aula
          </Link>
        </p>
      </section>
    </>
  );
}
