import { ChileLanding } from "@/components/ChileLanding";
import { JsonLd } from "@/components/JsonLd";
import { faqContent } from "@/content/natyContent";
import { api, safeQuery } from "@/lib/api-server";
import { buildMetadata, faqJsonLd } from "@/lib/seo";
import "./landing.css";

// Next.js lee este valor estáticamente, así que debe ser un literal.
export const revalidate = 300;

export const metadata = buildMetadata({
  title: "Enfermera estética en Viña del Mar y Providencia · Retiro de acrocordones",
  description:
    "Atención de enfermería estética en Viña del Mar y Providencia (Santiago) especializada en retiro de acrocordones. Evaluación personalizada, técnica segura y reserva de hora en línea.",
  path: "/",
});

/**
 * Inicio para Chile. Quien navega desde otro país no llega aquí: `middleware.ts` le muestra
 * `/internacional` en la misma dirección.
 */
export default async function HomePage() {
  const services = await safeQuery(
    () => api.catalog.listServices({ kind: "service" }),
    [],
    "catalog.listServices"
  );
  const service = services[0] ?? null;

  return (
    <>
      <JsonLd data={faqJsonLd(faqContent.items)} />
      <ChileLanding service={service} />
    </>
  );
}
