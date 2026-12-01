import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** El correo trae al usuario aquí; el botón es lo que gasta el enlace (ver /api/aula/entrar). */
export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) redirect("/aula");

  return (
    <section className="section-wrap" style={{ padding: "4rem 0" }}>
      <div className="rose-block">
        <p className="eyebrow">Aula online</p>
        <h1 style={{ fontSize: "clamp(2rem, 4vw, 3.2rem)", margin: "0 0 1rem" }}>
          Todo listo para entrar.
        </h1>
        <p style={{ marginBottom: "1.4rem" }}>
          Toca el botón para abrir tu aula en este dispositivo.
        </p>
        <form action="/api/aula/entrar" method="post">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="primary-link">
            Entrar al aula
          </button>
        </form>
      </div>
    </section>
  );
}
