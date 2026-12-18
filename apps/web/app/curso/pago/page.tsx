import { CheckCircle2, Clock, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { PurchaseTracker } from "@/components/PurchaseTracker";
import { api, safeQuery } from "@/lib/api-server";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = {
  ...buildMetadata({
    title: "Resultado de tu pago · Curso",
    description: "Estado de tu pago del curso.",
    path: "/curso/pago",
  }),
  robots: { index: false, follow: false },
};

/** Resultado de un pago con PayPal. Lo que se muestra sale de la base, nunca de lo que diga la URL. */
export default async function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const { p } = await searchParams;
  const result = p
    ? await safeQuery(
        () => api.course.purchaseStatus({ publicId: p }),
        null,
        "course.purchaseStatus"
      )
    : null;
  const status = result?.status ?? null;

  return (
    <section className="section-wrap" style={{ padding: "4rem 0 5rem" }}>
      <div
        className="notice"
        role="status"
        style={{ display: "grid", gap: ".9rem", justifyItems: "start", maxWidth: "640px" }}
      >
        {status === "approved" ? (
          <>
            {p && result ? (
              <PurchaseTracker
                id={p}
                value={result.currency === "USD" ? result.amountUsdCents / 100 : result.amountClp}
                currency={result.currency === "USD" ? "USD" : "CLP"}
              />
            ) : null}
            <p
              style={{
                margin: 0,
                display: "flex",
                gap: ".5rem",
                alignItems: "center",
                fontWeight: 700,
              }}
            >
              <CheckCircle2 size={20} aria-hidden="true" /> Payment received. Welcome to the course!
              / ¡Pago recibido!
            </p>
            <p style={{ margin: 0 }}>
              Te enviamos un correo con el botón para entrar al aula. Si no lo ves en unos minutos,
              revisa spam o pídelo de nuevo en el aula con el mismo correo con que compraste.
            </p>
            <Link className="primary-link" href="/aula">
              Ir al aula
            </Link>
          </>
        ) : status === "pending" ? (
          <>
            <p
              style={{
                margin: 0,
                display: "flex",
                gap: ".5rem",
                alignItems: "center",
                fontWeight: 700,
              }}
            >
              <Clock size={20} aria-hidden="true" /> Estamos confirmando tu pago
            </p>
            <p style={{ margin: 0 }}>
              PayPal aún no nos confirma el cobro. Cuando lo haga te llegará un correo con el acceso
              al aula; suele tardar pocos minutos.
            </p>
          </>
        ) : (
          <>
            <p
              style={{
                margin: 0,
                display: "flex",
                gap: ".5rem",
                alignItems: "center",
                fontWeight: 700,
              }}
            >
              <TriangleAlert size={20} aria-hidden="true" /> No pudimos completar el pago
            </p>
            <p style={{ margin: 0 }}>
              No se te cobró nada. Puedes intentarlo de nuevo desde la página del curso.
            </p>
            <Link className="primary-link" href="/curso">
              Volver al curso
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
