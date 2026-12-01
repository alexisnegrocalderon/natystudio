"use client";

import { ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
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
  const refresh = () => utils.admin.courses.get.invalidate({ id: courseId });
  const onError = (error: { message: string }) => toast.error(error.message);

  const [moduleTitle, setModuleTitle] = useState("");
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

  return (
    <>
      <div className="admin-header">
        <div>
          <h1>{data.course.title}</h1>
          <p>Módulos y lecciones. Una lección sólo la ven las alumnas cuando está publicada.</p>
        </div>
        <Link className="ghost-link" href="/admin/cursos">
          <ArrowLeft size={15} /> Volver a cursos
        </Link>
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
                      {lesson.videoId ? "· con video" : "· sólo texto"} ·{" "}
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
                <label htmlFor={`lv-${module.id}`}>Video (ID en Bunny Stream)</label>
                <input
                  id={`lv-${module.id}`}
                  value={draft.videoId}
                  onChange={e => setDraft({ ...draft, videoId: e.target.value })}
                  placeholder="Opcional. Está en Bunny, al abrir el video."
                />
              </div>
              <div className="field">
                <label htmlFor={`lc-${module.id}`}>Texto de la lección</label>
                <textarea
                  id={`lc-${module.id}`}
                  value={draft.content}
                  onChange={e => setDraft({ ...draft, content: e.target.value })}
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
        <h2>Alumnas inscritas</h2>
        {enrolled && enrolled.length > 0 ? (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: ".4rem" }}>
            {enrolled.map(row => (
              <li key={row.id}>
                {row.customerName}{" "}
                <small style={{ color: "var(--muted)" }}>{row.customerEmail}</small>{" "}
                <small style={{ color: "var(--muted)" }}>
                  · {row.status === "active" ? "activa" : "revocada"} ·{" "}
                  {row.expiresAt
                    ? `vence ${new Date(row.expiresAt).toLocaleDateString("es-CL")}`
                    : "de por vida"}
                </small>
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
