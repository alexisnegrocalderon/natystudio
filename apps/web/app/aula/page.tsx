import { GraduationCap, LogOut } from "lucide-react";
import Link from "next/link";
import { listAllCoursesForAdmin, listStudentCourses } from "@naty/api/services/aula";
import { getAulaViewer } from "@/lib/aula-session";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function AulaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const viewer = await getAulaViewer();

  if (!viewer) {
    return (
      <section className="section-wrap" style={{ padding: "4rem 0" }}>
        <div className="rose-block reveal-up">
          <p className="eyebrow">
            <GraduationCap size={16} aria-hidden="true" /> Aula online
          </p>
          <h1
            style={{
              fontSize: "clamp(2.2rem, 4.5vw, 3.8rem)",
              lineHeight: 0.98,
              margin: "0 0 1.2rem",
            }}
          >
            Entra a tu <em style={{ fontStyle: "normal", color: "#613044" }}>curso.</em>
          </h1>
          <p style={{ marginBottom: "1.6rem" }}>
            Acá está tu material: lecciones, videos demostrativos, práctica y documentos para
            imprimir.
          </p>
          <LoginForm linkError={error === "enlace"} />
        </div>
      </section>
    );
  }

  const isAdmin = viewer.kind === "admin";
  const items = isAdmin
    ? (await listAllCoursesForAdmin()).map(item => ({ ...item, draft: !item.course.active }))
    : (await listStudentCourses(viewer.customerId)).map(item => ({ ...item, draft: false }));

  return (
    <section className="section-wrap" style={{ padding: "3rem 0 5rem" }}>
      {isAdmin ? (
        <div className="notice" style={{ marginBottom: "1.6rem" }}>
          <p style={{ margin: 0 }}>
            <strong>Vista de administradora.</strong> Así ven el aula tus alumnas. Aquí también ves
            los cursos y las lecciones en borrador (marcados). Para probar el ingreso real con
            enlace al correo, abre el sitio en una ventana privada.{" "}
            <Link href="/admin/cursos">Volver al panel</Link>
          </p>
        </div>
      ) : null}

      <div className="section-heading reveal-up" style={{ marginBottom: "2rem" }}>
        <p className="eyebrow">{isAdmin ? "Vista previa" : `Hola, ${viewer.name.split(" ")[0]}`}</p>
        <h1 style={{ fontSize: "clamp(2rem, 4vw, 3.2rem)" }}>
          Tus <em>cursos.</em>
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="empty-slots">
          Todavía no tienes cursos activos. Si crees que es un error, escríbenos por WhatsApp.
        </div>
      ) : (
        <div className="card-grid">
          {items.map(({ course, completed, total, draft }) => {
            const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
            return (
              <article className="service-card" key={course.id}>
                <h3>
                  <Link href={`/aula/${course.slug}`}>{course.title}</Link>
                  {draft ? (
                    <small style={{ marginLeft: ".5rem", opacity: 0.7 }}>(borrador)</small>
                  ) : null}
                </h3>
                <p>{course.shortDescription}</p>
                {!isAdmin ? (
                  <div>
                    <div
                      style={{
                        height: "6px",
                        borderRadius: "99px",
                        background: "rgba(97,48,68,.15)",
                        overflow: "hidden",
                      }}
                      aria-hidden="true"
                    >
                      <div
                        style={{ width: `${percent}%`, height: "100%", background: "#c9788f" }}
                      />
                    </div>
                    <p style={{ fontSize: ".82rem", margin: ".4rem 0 0" }}>
                      {completed} de {total} lecciones · {percent}%
                    </p>
                  </div>
                ) : (
                  <p style={{ fontSize: ".82rem", margin: 0 }}>{total} lecciones publicadas</p>
                )}
                <Link className="primary-link" href={`/aula/${course.slug}`}>
                  {completed > 0 ? "Continuar" : "Empezar"}
                </Link>
              </article>
            );
          })}
        </div>
      )}

      {!isAdmin ? (
        <form action="/api/aula/salir" method="post" style={{ marginTop: "2.4rem" }}>
          <button type="submit" className="ghost-link">
            <LogOut size={15} /> Cerrar sesión en este dispositivo
          </button>
        </form>
      ) : null}
    </section>
  );
}
