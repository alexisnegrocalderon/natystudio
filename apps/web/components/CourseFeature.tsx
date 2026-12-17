import {
  ArrowUpRight,
  BookOpen,
  FileText,
  GraduationCap,
  Hand,
  PlayCircle,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { RegionalPrice } from "@/components/RegionalPrice";

export type FeaturedCourse = {
  slug: string;
  title: string;
  shortDescription: string;
  priceClp: number;
  priceUsdCents: number;
  accessMonths: number | null;
  moduleCount: number;
  lessonCount: number;
};

const INCLUDES = [
  { icon: BookOpen, text: "Manual profesional y lecciones por capítulo, para estudiar a tu ritmo" },
  { icon: PlayCircle, text: "Videos demostrativos de casos reales" },
  { icon: FileText, text: "Kit de documentos clínicos para imprimir" },
  { icon: Hand, text: "Práctica de pulso guiada: «Suelta tu mano»" },
  { icon: Smartphone, text: "Desde tu celular o computador, con tu avance guardado" },
];

function accessLabel(months: number | null): string {
  if (months === null) return "De por vida";
  return `${months} ${months === 1 ? "mes" : "meses"} de acceso`;
}

/** Sección destacada del curso para la portada: datos reales del curso publicado desde el panel. */
export function CourseFeature({ course }: { course: FeaturedCourse }) {
  return (
    <section className="section-wrap" aria-labelledby="curso-destacado">
      <div
        className="rose-block reveal-up"
        style={{
          display: "grid",
          gap: "2.4rem",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          alignItems: "center",
        }}
      >
        <div>
          <p className="eyebrow">
            <GraduationCap size={16} aria-hidden="true" /> Curso online · Naty Studio Academy
          </p>
          <h2 id="curso-destacado" style={{ margin: "0 0 1rem" }}>
            {course.title}
          </h2>
          <p style={{ marginBottom: "1.4rem" }}>{course.shortDescription}</p>

          <div className="rose-detail-grid" style={{ marginBottom: "1.6rem" }}>
            <p>
              <span>Contenido</span>
              {course.moduleCount} módulos · {course.lessonCount} lecciones
            </p>
            <p>
              <span>Acceso</span>
              {accessLabel(course.accessMonths)}
            </p>
            <p>
              <span>Valor</span>
              <RegionalPrice priceClp={course.priceClp} priceUsdCents={course.priceUsdCents} />
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: ".8rem", alignItems: "center" }}>
            <Link className="primary-link" href={`/curso/${course.slug}`}>
              Conocer el curso <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <Link className="ghost-link" href="/aula">
              Ya soy alumna: entrar al aula
            </Link>
          </div>
        </div>

        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "1rem" }}>
          {INCLUDES.map(({ icon: Icon, text }) => (
            <li key={text} style={{ display: "flex", gap: ".8rem", alignItems: "flex-start" }}>
              <Icon size={20} aria-hidden="true" style={{ flex: "none", marginTop: ".15rem" }} />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
