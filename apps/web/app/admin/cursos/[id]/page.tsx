"use client";

import { ArrowLeft, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { formatClp } from "@naty/shared";
import { trpc } from "@/lib/trpc";

type LessonDraft = {
  title: string;
  summary: string;
  content: string;
  videoId: string;
  published: boolean;
};
const EMPTY_LESSON: LessonDraft = {
  title: "",
  summary: "",
  content: "",
  videoId: "",
  published: false,
};
const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "pendiente",
  approved: "pagada",
  rejected: "rechazada",
  cancelled: "cancelada",
  refunded: "devuelta (acceso revocado)",
};
const EMPTY_FILE = { title: "", description: "", path: "" };

export default function AdminCourseContentPage() {
  const params = useParams<{ id: string }>();
  const courseId = Number(params.id);
  const utils = trpc.useUtils();

  const { data, isLoading } = trpc.admin.courses.get.useQuery(
    { id: courseId },
    { enabled: Number.isFinite(courseId) }
  );
  const { data: enrolled } = trpc.admin.courses.enrollments.useQuery(
    { courseId },
    { enabled: Number.isFinite(courseId) }
  );
  const { data: purchases } = trpc.admin.courses.purchases.useQuery(
    { courseId },
    { enabled: Number.isFinite(courseId) }
  );
  const { data: bunny } = trpc.admin.courses.bunnyVideos.useQuery(undefined, { staleTime: 60_000 });
  const refresh = () => utils.admin.courses.get.invalidate({ id: courseId });
  const onError = (error: { message: string }) => toast.error(error.message);

  const [moduleTitle, setModuleTitle] = useState("");
  const [student, setStudent] = useState({ name: "", email: "" });
  const [fileDraft, setFileDraft] = useState(EMPTY_FILE);
  // Qué lección se edita (id) o a qué módulo se agrega una nueva (moduleId).
  const [editing, setEditing] = useState<{ lessonId: number | null; moduleId: number } | null>(
    null
  );
  const [draft, setDraft] = useState<LessonDraft>(EMPTY_LESSON);

  const createModule = trpc.admin.courses.modules.create.useMutation({
    onSuccess: () => {
      setModuleTitle("");
      void refresh();
    },
    onError,
  });
  const deleteModule = trpc.admin.courses.modules.delete.useMutation({
    onSuccess: () => void refresh(),
    onError,
  });
  const createLesson = trpc.admin.courses.lessons.create.useMutation({
    onSuccess: () => {
      toast.success("Lección creada.");
      setEditing(null);
      void refresh();
    },
    onError,
  });
  const updateLesson = trpc.admin.courses.lessons.update.useMutation({
    onSuccess: () => {
      toast.success("Lección guardada.");
      setEditing(null);
      void refresh();
    },
    onError,
  });
  const deleteLesson = trpc.admin.courses.lessons.delete.useMutation({
    onSuccess: () => void refresh(),
    onError,
  });

  const addFile = trpc.admin.courses.files.create.useMutation({
    onSuccess: () => {
      toast.success("Documento agregado.");
      setFileDraft(EMPTY_FILE);
      void refresh();
    },
    onError,
  });
  const deleteFile = trpc.admin.courses.files.delete.useMutation({
    onSuccess: () => void refresh(),
    onError,
  });

  const enroll = trpc.admin.courses.enroll.useMutation({
    onSuccess: ({ created }) => {
      toast.success(
        created ? "Alumna inscrita." : "La alumna ya estaba inscrita: se renovó su acceso."
      );
      setStudent({ name: "", email: "" });
      void utils.admin.courses.enrollments.invalidate({ courseId });
    },
    onError,
  });
  const revoke = trpc.admin.courses.revoke.useMutation({
    onSuccess: () => {
      toast.success("Acceso revocado.");
      void utils.admin.courses.enrollments.invalidate({ courseId });
    },
    onError,
  });

  function saveLesson() {
    if (!editing) return;
    if (editing.lessonId) updateLesson.mutate({ id: editing.lessonId, data: draft });
    else createLesson.mutate({ moduleId: editing.moduleId, ...draft });
  }

  if (isLoading) {
    return (
      <p style={{ color: "var(--muted)", display: "flex", gap: ".6rem", alignItems: "center" }}>
        <Loader2 size={17} className="animate-spin" /> Cargando…
      </p>
    );
  }
  if (!data) return <div className="empty-slots">El curso no existe.</div>;

  const savingLesson = createLesson.isPending || updateLesson.isPending;
  const hint = { fontSize: ".78rem", color: "var(--muted)" } as const;

  return (
    <>
      <div className="admin-header">
        <div>
          <h1>{data.course.title}</h1>
          <p>Módulos y lecciones. Una lección sólo la ven las alumnas cuando está publicada.</p>
        </div>
        <div className="row-actions">
          <Link className="ghost-link" href={`/aula/${data.course.slug}`} target="_blank">
            <ExternalLink size={15} /> Ver el aula
          </Link>
          <Link className="ghost-link" href="/admin/cursos">
            <ArrowLeft size={15} /> Volver a cursos
          </Link>
        </div>
      </div>

      {data.modules.map(module => (
        <section className="admin-card" key={module.id}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: ".6rem",
            }}
          >
            <h2 style={{ margin: 0 }}>{module.title}</h2>
            <button
              type="button"
              className="mini-button"
              data-variant="danger"
              onClick={() => {
                if (confirm(`¿Borrar el módulo “${module.title}” y sus lecciones?`)) {
                  deleteModule.mutate({ id: module.id });
                }
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>

          {module.lessons.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: ".85rem" }}>Sin lecciones todavía.</p>
          ) : (
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: "1rem 0",
                display: "grid",
                gap: ".5rem",
              }}
            >
              {module.lessons.map(lesson => (
                <li
                  key={lesson.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: ".6rem",
                  }}
                >
                  <span>
                    {lesson.title}{" "}
                    <small style={{ color: "var(--muted)" }}>
                      {lesson.videoId ? "· con video" : "· sólo texto"}
                      {lesson.files.length > 0 ? ` · ${lesson.files.length} doc.` : ""} ·{" "}
                      {lesson.published ? "publicada" : "borrador"}
                    </small>
                  </span>
                  <span className="row-actions">
                    <button
                      type="button"
                      className="mini-button"
                      onClick={() => {
                        setDraft({
                          title: lesson.title,
                          summary: lesson.summary,
                          content: lesson.content,
                          videoId: lesson.videoId ?? "",
                          published: lesson.published,
                        });
                        setFileDraft(EMPTY_FILE);
                        setEditing({ lessonId: lesson.id, moduleId: module.id });
                      }}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="mini-button"
                      data-variant="danger"
                      onClick={() => {
                        if (confirm(`¿Borrar la lección “${lesson.title}”?`))
                          deleteLesson.mutate({ id: lesson.id });
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {editing?.moduleId === module.id ? (
            <div style={{ borderTop: "1px solid var(--line, #ffffff22)", paddingTop: "1rem" }}>
              <div className="field">
                <label htmlFor={`lt-${module.id}`}>Título de la lección</label>
                <input
                  id={`lt-${module.id}`}
                  value={draft.title}
                  onChange={e => setDraft({ ...draft, title: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`ls-${module.id}`}>Objetivo (una frase)</label>
                <input
                  id={`ls-${module.id}`}
                  value={draft.summary}
                  onChange={e => setDraft({ ...draft, summary: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`lv-${module.id}`}>Video</label>
                {bunny?.configured && bunny.videos.length > 0 ? (
                  <select
                    id={`lv-${module.id}`}
                    value={draft.videoId}
                    onChange={e => setDraft({ ...draft, videoId: e.target.value })}
                  >
                    <option value="">Sin video (lección de texto)</option>
                    {bunny.videos.map(video => (
                      <option key={video.id} value={video.id}>
                        {video.title} · {video.status}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`lv-${module.id}`}
                    value={draft.videoId}
                    onChange={e => setDraft({ ...draft, videoId: e.target.value })}
                    placeholder="ID del video en Bunny (no se pudo cargar la lista)"
                  />
                )}
              </div>
              <div className="field">
                <label htmlFor={`lc-${module.id}`}>Texto de la lección</label>
                <textarea
                  id={`lc-${module.id}`}
                  value={draft.content}
                  onChange={e => setDraft({ ...draft, content: e.target.value })}
                  placeholder="Separa los párrafos con una línea en blanco."
                />
              </div>
              <label
                style={{ display: "flex", gap: ".6rem", alignItems: "center", fontSize: ".88rem" }}
              >
                <input
                  type="checkbox"
                  checked={draft.published}
                  onChange={e => setDraft({ ...draft, published: e.target.checked })}
                />
                Publicada
              </label>

              <div style={{ marginTop: "1rem" }}>
                <h3 style={{ margin: "0 0 .6rem", fontSize: "1rem" }}>Documentos para descargar</h3>
                {editing.lessonId ? (
                  <>
                    {module.lessons
                      .find(item => item.id === editing.lessonId)
                      ?.files.map(file => (
                        <p
                          key={file.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: ".6rem",
                            margin: ".3rem 0",
                          }}
                        >
                          <span>
                            {file.title}{" "}
                            <small style={{ color: "var(--muted)" }}>{file.path}</small>
                          </span>
                          <button
                            type="button"
                            className="mini-button"
                            data-variant="danger"
                            onClick={() => deleteFile.mutate({ id: file.id })}
                          >
                            <Trash2 size={13} />
                          </button>
                        </p>
                      ))}
                    <div className="field">
                      <label htmlFor="file-title">Nombre del documento</label>
                      <input
                        id="file-title"
                        value={fileDraft.title}
                        onChange={e => setFileDraft({ ...fileDraft, title: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="file-path">Ruta en Bunny Storage</label>
                      <input
                        id="file-path"
                        value={fileDraft.path}
                        onChange={e => setFileDraft({ ...fileDraft, path: e.target.value })}
                        placeholder="MANUAL DEL CURSO/Manual profesional.pdf"
                      />
                      <p style={{ ...hint, margin: 0 }}>
                        Tal como aparece en el File Manager de Bunny, respetando mayúsculas.
                      </p>
                    </div>
                    <div className="field">
                      <label htmlFor="file-desc">Cuándo usarlo (opcional)</label>
                      <input
                        id="file-desc"
                        value={fileDraft.description}
                        onChange={e => setFileDraft({ ...fileDraft, description: e.target.value })}
                      />
                    </div>
                    <button
                      type="button"
                      className="mini-button"
                      disabled={
                        addFile.isPending ||
                        fileDraft.title.trim().length < 2 ||
                        fileDraft.path.trim().length < 3
                      }
                      onClick={() => addFile.mutate({ lessonId: editing.lessonId!, ...fileDraft })}
                    >
                      <Plus size={13} /> Agregar documento
                    </button>
                  </>
                ) : (
                  <p style={hint}>Guarda la lección primero para poder adjuntarle documentos.</p>
                )}
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="primary-link"
                  onClick={saveLesson}
                  disabled={savingLesson}
                >
                  {savingLesson ? <Loader2 size={16} className="animate-spin" /> : null}
                  {editing.lessonId ? "Guardar lección" : "Crear lección"}
                </button>
                <button type="button" className="ghost-link" onClick={() => setEditing(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="mini-button"
              onClick={() => {
                setDraft(EMPTY_LESSON);
                setEditing({ lessonId: null, moduleId: module.id });
              }}
            >
              <Plus size={13} /> Agregar lección
            </button>
          )}
        </section>
      ))}

      <section className="admin-card">
        <h2>Nuevo módulo</h2>
        <div className="field-row">
          <input
            aria-label="Nombre del módulo"
            value={moduleTitle}
            onChange={e => setModuleTitle(e.target.value)}
            placeholder="Ej.: Fundamentos y seguridad"
          />
          <button
            type="button"
            className="primary-link"
            disabled={moduleTitle.trim().length < 2 || createModule.isPending}
            onClick={() => createModule.mutate({ courseId, title: moduleTitle, description: "" })}
          >
            <Plus size={16} /> Agregar módulo
          </button>
        </div>
      </section>

      <section className="admin-card">
        <h2>Inscribir a una alumna</h2>
        <p style={{ ...hint, marginTop: 0 }}>
          Sirve para regalos, pagos por transferencia y para probar el ingreso con tu propio correo.
          Queda con el acceso que configuraste en el curso. Después entra desde /aula con ese
          correo, en una ventana privada para verlo como alumna.
        </p>
        <div className="field-row">
          <div className="field">
            <label htmlFor="al-name">Nombre</label>
            <input
              id="al-name"
              value={student.name}
              onChange={e => setStudent({ ...student, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="al-email">Correo</label>
            <input
              id="al-email"
              type="email"
              value={student.email}
              onChange={e => setStudent({ ...student, email: e.target.value })}
            />
          </div>
        </div>
        <button
          type="button"
          className="primary-link"
          disabled={
            enroll.isPending || student.name.trim().length < 2 || !student.email.includes("@")
          }
          onClick={() => enroll.mutate({ courseId, ...student })}
        >
          {enroll.isPending ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}{" "}
          Inscribir
        </button>
      </section>

      <section className="admin-card">
        <h2>Compras en línea</h2>
        {purchases && purchases.length > 0 ? (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: ".5rem" }}>
            {purchases.map(purchase => (
              <li key={purchase.id}>
                {purchase.customerName}{" "}
                <small style={{ color: "var(--muted)" }}>{purchase.customerEmail}</small>{" "}
                <small style={{ color: "var(--muted)" }}>
                  · {new Date(purchase.createdAt).toLocaleString("es-CL")} ·{" "}
                  {formatClp(purchase.amountClp)} (a ti te llegan{" "}
                  {formatClp(purchase.amountClp - purchase.feeClp)}) ·{" "}
                  {PAYMENT_STATUS_LABEL[purchase.status] ?? purchase.status}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ color: "var(--muted)", fontSize: ".85rem" }}>
            Todavía no hay compras en línea.
          </p>
        )}
      </section>

      <section className="admin-card">
        <h2>Alumnas inscritas</h2>
        {enrolled && enrolled.length > 0 ? (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: ".5rem" }}>
            {enrolled.map(row => (
              <li
                key={row.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: ".6rem",
                  alignItems: "center",
                }}
              >
                <span>
                  {row.customerName}{" "}
                  <small style={{ color: "var(--muted)" }}>{row.customerEmail}</small>{" "}
                  <small style={{ color: "var(--muted)" }}>
                    · {row.status === "active" ? "activa" : "revocada"} ·{" "}
                    {row.expiresAt
                      ? `vence ${new Date(row.expiresAt).toLocaleDateString("es-CL")}`
                      : "de por vida"}
                  </small>
                </span>
                {row.status === "active" ? (
                  <button
                    type="button"
                    className="mini-button"
                    data-variant="danger"
                    onClick={() => {
                      if (confirm(`¿Quitar el acceso de ${row.customerName}?`))
                        revoke.mutate({ id: row.id });
                    }}
                  >
                    Revocar
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ color: "var(--muted)", fontSize: ".85rem" }}>Aún no hay alumnas inscritas.</p>
        )}
      </section>
    </>
  );
}
