"use client";

import { Loader2, Plus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { courseInputSchema, formatClp, formatUsd, type CourseInput } from "@naty/shared";
import { trpc } from "@/lib/trpc";

const EMPTY: CourseInput = {
  slug: "",
  title: "",
  shortDescription: "",
  longDescription: "",
  priceClp: 0,
  priceUsdCents: 0,
  accessMonths: 12,
  pathMode: "hybrid",
  welcomeVideoId: "",
  imageUrl: "",
  active: false,
  sortOrder: 0,
};

const PATH_MODE_LABEL: Record<CourseInput["pathMode"], string> = {
  guided: "Ruta guiada (una lección tras otra)",
  hybrid: "Híbrido (sugiere el orden, pero puede saltar)",
  library: "Biblioteca libre (todo abierto)",
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function accessLabel(months: number | null): string {
  if (months === null) return "De por vida";
  return months === 12 ? "12 meses" : `${months} ${months === 1 ? "mes" : "meses"}`;
}

export default function AdminCoursesPage() {
  const utils = trpc.useUtils();
  const { data: courses, isLoading } = trpc.admin.courses.list.useQuery();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CourseInput>(EMPTY);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const refresh = () => utils.admin.courses.list.invalidate();

  function close() {
    setOpen(false);
    setEditingId(null);
    setForm(EMPTY);
    setErrors({});
  }

  const create = trpc.admin.courses.create.useMutation({
    onSuccess: () => {
      toast.success("Curso creado. Agrega módulos y lecciones, y actívalo cuando esté listo.");
      close();
      void refresh();
    },
    onError: error => toast.error(error.message),
  });

  const update = trpc.admin.courses.update.useMutation({
    onSuccess: () => {
      toast.success("Curso actualizado.");
      close();
      void refresh();
    },
    onError: error => toast.error(error.message),
  });

  function startEdit(course: NonNullable<typeof courses>[number]) {
    setEditingId(course.id);
    setForm({
      slug: course.slug,
      title: course.title,
      shortDescription: course.shortDescription,
      longDescription: course.longDescription ?? "",
      priceClp: course.priceClp,
      priceUsdCents: course.priceUsdCents,
      accessMonths: course.accessMonths,
      pathMode: course.pathMode,
      welcomeVideoId: course.welcomeVideoId ?? "",
      imageUrl: course.imageUrl ?? "",
      active: course.active,
      sortOrder: course.sortOrder,
    });
    setErrors({});
    setOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit() {
    const result = courseInputSchema.safeParse(form);
    if (!result.success) {
      const found: Record<string, string> = {};
      for (const issue of result.error.issues) found[String(issue.path[0])] ??= issue.message;
      setErrors(found);
      return;
    }
    if (editingId) update.mutate({ id: editingId, data: result.data });
    else create.mutate(result.data);
  }

  const saving = create.isPending || update.isPending;
  const lifetime = form.accessMonths === null;

  return (
    <>
      <div className="admin-header">
        <div>
          <h1>Cursos</h1>
          <p>Precio, duración del acceso y contenido de cada curso.</p>
        </div>
        <button
          type="button"
          className="primary-link"
          onClick={() => {
            setForm(EMPTY);
            setEditingId(null);
            setOpen(true);
          }}
        >
          <Plus size={16} /> Nuevo curso
        </button>
      </div>

      {open ? (
        <section className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2>{editingId ? "Configuración del curso" : "Nuevo curso"}</h2>
            <button type="button" className="mini-button" onClick={close}>
              <X size={13} />
            </button>
          </div>

          <div className="field">
            <label htmlFor="titulo">Nombre del curso</label>
            <input
              id="titulo"
              value={form.title}
              onChange={event => {
                const title = event.target.value;
                setForm(current => ({
                  ...current,
                  title,
                  slug: editingId ? current.slug : slugify(title),
                }));
              }}
            />
            {errors.title ? <p className="field-error">{errors.title}</p> : null}
          </div>

          <div className="field">
            <label htmlFor="slug">Dirección en el sitio</label>
            <input
              id="slug"
              value={form.slug}
              onChange={event => setForm({ ...form, slug: event.target.value })}
            />
            <p style={{ fontSize: ".74rem", color: "var(--muted)", margin: 0 }}>
              /curso/{form.slug || "…"}
            </p>
            {errors.slug ? <p className="field-error">{errors.slug}</p> : null}
          </div>

          <div className="field">
            <label htmlFor="corta">Descripción corta</label>
            <textarea
              id="corta"
              style={{ minHeight: "80px" }}
              value={form.shortDescription}
              onChange={event => setForm({ ...form, shortDescription: event.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="larga">Descripción completa</label>
            <textarea
              id="larga"
              value={form.longDescription ?? ""}
              onChange={event => setForm({ ...form, longDescription: event.target.value })}
              placeholder="Separa los párrafos con una línea en blanco."
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="precio">Precio (CLP)</label>
              <input
                id="precio"
                type="number"
                min={0}
                value={form.priceClp}
                onChange={event => setForm({ ...form, priceClp: Number(event.target.value) })}
              />
              <p style={{ fontSize: ".74rem", color: "var(--muted)", margin: 0 }}>
                {form.priceClp > 0
                  ? formatClp(form.priceClp)
                  : "En 0 el curso no se puede comprar."}
              </p>
              {errors.priceClp ? <p className="field-error">{errors.priceClp}</p> : null}
            </div>

            <div className="field">
              <label htmlFor="precio-usd">Precio fuera de Chile (USD)</label>
              <input
                id="precio-usd"
                type="number"
                min={0}
                step={1}
                value={form.priceUsdCents / 100}
                onChange={event =>
                  setForm({ ...form, priceUsdCents: Math.round(Number(event.target.value) * 100) })
                }
              />
              <p style={{ fontSize: ".74rem", color: "var(--muted)", margin: 0 }}>
                {form.priceUsdCents > 0
                  ? `${formatUsd(form.priceUsdCents)} · lo ven EE.UU. y el resto del mundo`
                  : "En 0 no se vende en dólares."}
              </p>
              {errors.priceUsdCents ? <p className="field-error">{errors.priceUsdCents}</p> : null}
            </div>

            <div className="field">
              <label htmlFor="acceso">Duración del acceso</label>
              <select
                id="acceso"
                value={lifetime ? "lifetime" : "months"}
                onChange={event =>
                  setForm({
                    ...form,
                    accessMonths:
                      event.target.value === "lifetime" ? null : (form.accessMonths ?? 12),
                  })
                }
              >
                <option value="months">Por un tiempo</option>
                <option value="lifetime">De por vida</option>
              </select>
              {!lifetime ? (
                <input
                  aria-label="Meses de acceso"
                  type="number"
                  min={1}
                  max={120}
                  value={form.accessMonths ?? 12}
                  onChange={event => setForm({ ...form, accessMonths: Number(event.target.value) })}
                />
              ) : null}
              <p style={{ fontSize: ".74rem", color: "var(--muted)", margin: 0 }}>
                {lifetime
                  ? "La alumna conserva el acceso para siempre."
                  : `${accessLabel(form.accessMonths)} desde la compra. Cambiarlo sólo afecta a las compras nuevas.`}
              </p>
              {errors.accessMonths ? <p className="field-error">{errors.accessMonths}</p> : null}
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="recorrido">Recorrido</label>
              <select
                id="recorrido"
                value={form.pathMode}
                onChange={event =>
                  setForm({ ...form, pathMode: event.target.value as CourseInput["pathMode"] })
                }
              >
                {Object.entries(PATH_MODE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bienvenida">Video de bienvenida (ID en Bunny)</label>
              <input
                id="bienvenida"
                value={form.welcomeVideoId ?? ""}
                onChange={event => setForm({ ...form, welcomeVideoId: event.target.value })}
                placeholder="Opcional"
              />
            </div>
          </div>

          <label
            style={{ display: "flex", gap: ".6rem", alignItems: "center", fontSize: ".88rem" }}
          >
            <input
              type="checkbox"
              checked={form.active}
              onChange={event => setForm({ ...form, active: event.target.checked })}
            />
            Publicado (visible y a la venta en el sitio)
          </label>

          <div className="form-actions">
            <button type="button" className="primary-link" onClick={submit} disabled={saving}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : null}
              {editingId ? "Guardar cambios" : "Crear curso"}
            </button>
            <button type="button" className="ghost-link" onClick={close}>
              Cancelar
            </button>
          </div>
        </section>
      ) : null}

      {isLoading ? (
        <p style={{ color: "var(--muted)", display: "flex", gap: ".6rem", alignItems: "center" }}>
          <Loader2 size={17} className="animate-spin" /> Cargando cursos…
        </p>
      ) : courses && courses.length > 0 ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Curso</th>
                <th>Precio</th>
                <th>Acceso</th>
                <th>Alumnas</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {courses.map(course => (
                <tr key={course.id}>
                  <td data-label="Curso">
                    <strong style={{ color: "var(--paper)" }}>{course.title}</strong>
                    <br />
                    <small style={{ color: "var(--muted)" }}>/curso/{course.slug}</small>
                  </td>
                  <td data-label="Precio">
                    {course.priceClp > 0 ? formatClp(course.priceClp) : "Sin definir"}
                    {course.priceUsdCents > 0 ? (
                      <>
                        <br />
                        <small style={{ color: "var(--muted)" }}>
                          {formatUsd(course.priceUsdCents)}
                        </small>
                      </>
                    ) : null}
                  </td>
                  <td data-label="Acceso">{accessLabel(course.accessMonths)}</td>
                  <td data-label="Alumnas">{course.enrollmentCount}</td>
                  <td data-label="Estado">
                    <span
                      className="status-pill"
                      data-status={course.active ? "confirmed" : "cancelled"}
                    >
                      {course.active ? "Publicado" : "Borrador"}
                    </span>
                  </td>
                  <td data-cell="actions">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="mini-button"
                        onClick={() => startEdit(course)}
                      >
                        Configurar
                      </button>
                      <Link className="mini-button" href={`/admin/cursos/${course.id}`}>
                        Contenido
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-slots">
          Todavía no hay cursos. Crea el primero para empezar a armar el contenido.
        </div>
      )}
    </>
  );
}
