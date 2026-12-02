"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function CompleteButton(props: {
  courseId: number;
  lessonId: number;
  completed: boolean;
  nextHref: string | null;
}) {
  const router = useRouter();
  const [done, setDone] = useState(props.completed);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      const completed = !done;
      const response = await fetch("/api/aula/progreso", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseId: props.courseId, lessonId: props.lessonId, completed }),
      });
      if (!response.ok) throw new Error();
      setDone(completed);
      if (completed && props.nextHref) router.push(props.nextHref);
      else router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={done ? "ghost-link" : "primary-link"}
      onClick={toggle}
      disabled={busy}
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
      {done
        ? "Completada · desmarcar"
        : props.nextHref
          ? "Marcar como completada y seguir"
          : "Marcar como completada"}
    </button>
  );
}
