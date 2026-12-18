import { UsaLanding } from "@/components/UsaLanding";
import { api, safeQuery } from "@/lib/api-server";
import "../landing.css";

export const revalidate = 300;

// Es la misma portada que se ve en "/" desde fuera de Chile: no se indexa por separado.
export const metadata = {
  title: "Curso online de retiro de acrocordones para profesionales de la salud",
  description:
    "Curso online de Naty, enfermera estética, para profesionales de la salud. Pago único en dólares.",
  robots: { index: false, follow: false },
};

export default async function InternationalPage() {
  const courses = await safeQuery(() => api.catalog.listCourses(), [], "catalog.listCourses");
  const course = courses[0] ?? null;
  return <UsaLanding course={course} />;
}
