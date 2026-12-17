"use client";

import { Loader2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { formatUsd } from "@naty/shared";
import { trpc } from "@/lib/trpc";
import { whatsappWithMessage } from "@/lib/site";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PROFESSIONS = [
  "Enfermera/o",
  "Matrona/ón",
  "Médico/a",
  "Odontólogo/a",
  "Técnico en enfermería",
  "Otro profesional de la salud",
];

/**
 * Compra del curso en dólares, para quien navega fuera de Chile. Pide los datos de la alumna y su registro
 * profesional (el curso es sólo para profesionales de la salud) y la manda a pagar a PayPal.
 */
export function CoursePayPalCheckout({
  course,
}: {
  course: { id: number; title: string; priceUsdCents: number };
}) {
  const { data: config } = trpc.config.useQuery();
  const start = trpc.course.startPaypal.useMutation();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    profession: PROFESSIONS[0],
    license: "",
    declaration: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  if (config && !config.paypalEnabled) {
    return (
      <div className="notice" data-tone="warn">
        <TriangleAlert size={18} />
        <span>
          Valor del curso: <strong>{formatUsd(course.priceUsdCents)}</strong>. La compra en línea
          todavía no está disponible.{" "}
          <a
            className="text-link"
            href={whatsappWithMessage(
              `Hola, quiero inscribirme en el curso "${course.title}" desde fuera de Chile.`
            )}
            target="_blank"
            rel="noreferrer"
          >
            Escríbenos por WhatsApp
          </a>{" "}
          y te ayudamos a inscribirte.
        </span>
      </div>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);

    const found: Record<string, string> = {};
    if (form.name.trim().length < 2) found.name = "Necesitamos tu nombre.";
    if (!EMAIL_PATTERN.test(form.email.trim())) found.email = "Revisa tu correo electrónico.";
    if (form.license.trim().length < 3)
      found.license = "Indica tu número de licencia o registro y quién lo emite.";
    if (!form.declaration) found.declaration = "Debes confirmar que eres profesional de la salud.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      const result = await start.mutateAsync({
        courseId: course.id,
        customer: {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim() || undefined,
        },
        professional: { profession: form.profession, license: form.license.trim() },
        declaration: true,
      });
      setRedirecting(true);
      window.location.assign(result.approveUrl);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo abrir PayPal.");
    }
  }

  const busy = start.isPending || redirecting;

  return (
    <form onSubmit={submit} className="stack" style={{ maxWidth: "520px" }} noValidate>
      <p style={{ margin: 0 }}>
        Valor: <strong>{formatUsd(course.priceUsdCents)}</strong> · pago único con PayPal o tarjeta.
      </p>

      <div className="field">
        <label htmlFor="pp-name">Nombre completo</label>
        <input
          id="pp-name"
          autoComplete="name"
          value={form.name}
          onChange={e => setForm({ ...form, name: e.target.value })}
        />
        {errors.name ? <p className="field-error">{errors.name}</p> : null}
      </div>

      <div className="field">
        <label htmlFor="pp-email">Correo electrónico</label>
        <input
          id="pp-email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={e => setForm({ ...form, email: e.target.value })}
        />
        <p style={{ fontSize: ".78rem", margin: 0, opacity: 0.75 }}>
          Aquí te enviamos el enlace para entrar al aula. Con este mismo correo vas a ingresar
          siempre.
        </p>
        {errors.email ? <p className="field-error">{errors.email}</p> : null}
      </div>

      <div className="field">
        <label htmlFor="pp-phone">Teléfono (opcional)</label>
        <input
          id="pp-phone"
          type="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={e => setForm({ ...form, phone: e.target.value })}
        />
      </div>

      <div className="field">
        <label htmlFor="pp-profession">Profesión</label>
        <select
          id="pp-profession"
          value={form.profession}
          onChange={e => setForm({ ...form, profession: e.target.value })}
        >
          {PROFESSIONS.map(option => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="pp-license">Licencia o registro profesional</label>
        <input
          id="pp-license"
          placeholder="N.º de licencia, y estado o entidad que la emite"
          value={form.license}
          onChange={e => setForm({ ...form, license: e.target.value })}
        />
        {errors.license ? <p className="field-error">{errors.license}</p> : null}
      </div>

      <label
        style={{ display: "flex", gap: ".6rem", alignItems: "flex-start", fontSize: ".88rem" }}
      >
        <input
          type="checkbox"
          checked={form.declaration}
          onChange={e => setForm({ ...form, declaration: e.target.checked })}
          style={{ marginTop: ".2rem" }}
        />
        <span>
          Declaro que soy profesional de la salud y que usaré este contenido dentro del alcance de
          mi licencia.
        </span>
      </label>
      {errors.declaration ? <p className="field-error">{errors.declaration}</p> : null}

      <button type="submit" className="primary-link" disabled={busy}>
        {busy ? (
          <>
            <Loader2 size={16} className="animate-spin" /> Abriendo PayPal…
          </>
        ) : (
          `Pagar ${formatUsd(course.priceUsdCents)} con PayPal`
        )}
      </button>

      {notice ? (
        <div className="notice" data-tone="error">
          <TriangleAlert size={18} />
          <span>{notice}</span>
        </div>
      ) : null}
    </form>
  );
}
