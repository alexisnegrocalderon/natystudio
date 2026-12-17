import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseCheckout } from "@/components/CourseCheckout";
import { JsonLd } from "@/components/JsonLd";
import { RegionSwitcher } from "@/components/RegionSwitcher";
import { api, safeQuery } from "@/lib/api-server";
import { coursePriceLabel } from "@/lib/course-price";
import { getPricingRegion } from "@/lib/region";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import { whatsappWithMessage } from "@/lib/site";

// La página depende del país de la visita (precio en CLP o USD), así que se arma en cada petición.
export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

const getCourse = (slug: string) =>
  safeQuery(
    () => api.catalog.getCourseSyllabus({ slug }),
    null,
    "catalog.getCourseSyllabus (detalle)"
  );

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourse(slug);
  if (!course) return {};
  return buildMetadata({
    title: `${course.title} · Curso online`,
    description: course.shortDescription.slice(0, 160),
    path: `/curso/${course.slug}`,
  });
}

const INCLUDES = [
  "Manual profesional del curso en PDF y lecciones por capítulo",
  "Videos demostrativos de casos reales",
  "Kit de documentos clínicos para imprimir",
  "Práctica de pulso guiada",
  "Acceso desde tu celular o computador, con tu avance guardado",
];

export default async function CourseDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [course, region] = await Promise.all([getCourse(slug), getPricingRegion()]);
  if (!course) notFound();
  const priceLabel = coursePriceLabel(course, region);

  const lessonCount = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const paragraphs = (course.longDescription ?? "").split(/\n{2,}/).filter(Boolean);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Curso", path: "/curso" },
          { name: course.title, path: `/curso/${course.slug}` },
        ])}
      />

      <section className="section-wrap" style={{ padding: "4rem 0 2rem" }}>
        <div className="rose-block reveal-up">
          <p className="eyebrow">Curso online · Naty Studio Academy</p>
          <h1
            style={{
              maxWidth: "760px",
              fontSize: "clamp(2.2rem, 4.6vw, 4rem)",
              lineHeight: 0.98,
              margin: "0 0 1.2rem",
            }}
          >
            {course.title}
          </h1>
          <p>{course.shortDescription}</p>

          <div className="rose-detail-grid">
            <p>
              <span>Contenido</span>
              {course.modules.length} módulos · {lessonCount} lecciones
            </p>
            <p>
              <span>Acceso</span>
              {course.accessMonths === null
                ? "De por vida"
                : `${course.accessMonths} ${course.accessMonths === 1 ? "mes" : "meses"} desde la compra`}
            </p>
            <p>
              <span>Valor</span>
              {priceLabel ?? "Consulta el valor"}
            </p>
          </div>

          {priceLabel ? (
            <a className="primary-link" href="#inscribirme" style={{ marginTop: "1.4rem" }}>
              Quiero inscribirme
            </a>
          ) : null}
          <RegionSwitcher region={region} path={`/curso/${course.slug}`} />
        </div>
      </section>

      <section className="section-wrap" style={{ padding: "1rem 0 2rem" }}>
        <div
          style={{
            display: "grid",
            gap: "2.4rem",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          }}
        >
          <div className="prose-body">
            <h2>Sobre el curso</h2>
            {paragraphs.map((text, index) => (
              <p key={index}>{text}</p>
            ))}
          </div>
          <div>
            <h2>Qué incluye</h2>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: ".9rem" }}>
              {INCLUDES.map(item => (
                <li key={item} style={{ display: "flex", gap: ".7rem", alignItems: "flex-start" }}>
                  <CheckCircle2
                    size={19}
                    aria-hidden="true"
                    style={{ flex: "none", marginTop: ".15rem" }}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {course.modules.length > 0 ? (
        <section className="section-wrap" style={{ paddingBottom: "2rem" }}>
          <div className="section-heading" style={{ marginBottom: "1.6rem" }}>
            <p className="eyebrow">Temario</p>
            <h2>
              Lo que vas a <em>aprender.</em>
            </h2>
          </div>
          <div className="stack" style={{ gap: ".8rem" }}>
            {course.modules.map((module, index) => (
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

      <section
        className="section-wrap"
        id="inscribirme"
        style={{ padding: "2rem 0 5rem", scrollMarginTop: "6rem" }}
      >
        <div className="section-heading" style={{ marginBottom: "1.6rem" }}>
          <p className="eyebrow">Inscripción</p>
          <h2>
            Empieza <em>hoy.</em>
          </h2>
        </div>
        {region !== "cl" && priceLabel ? (
          // El pago en dólares (PayPal) llega en la siguiente etapa; mientras, la inscripción va por WhatsApp.
          <div className="notice">
            <span>
              Valor del curso online: <strong>{priceLabel}</strong>. Curso dirigido sólo a
              profesionales de la salud.{" "}
              <a
                className="text-link"
                href={whatsappWithMessage(
                  `Hola, quiero inscribirme en el curso "${course.title}" desde fuera de Chile.`
                )}
                target="_blank"
                rel="noreferrer"
              >
                Escríbenos para inscribirte
              </a>
            </span>
          </div>
        ) : region === "cl" && course.priceClp > 0 ? (
          <CourseCheckout
            course={{
              id: course.id,
              title: course.title,
              priceClp: course.priceClp,
              accessMonths: course.accessMonths,
            }}
          />
        ) : (
          <div className="notice">
            <span>
              La inscripción en línea se abrirá pronto. Escríbenos y te avisamos apenas esté
              disponible.
            </span>
          </div>
        )}
        <p style={{ marginTop: "2rem", fontSize: ".82rem", opacity: 0.75, maxWidth: "640px" }}>
          Material educativo de uso exclusivo para alumnas: no puede reproducirse sin autorización
          escrita. No reemplaza la evaluación ni el diagnóstico médico, las instrucciones del
          fabricante del equipo ni la normativa vigente.
        </p>
      </section>
    </>
  );
}
