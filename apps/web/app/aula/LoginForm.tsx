"use client";

import { Loader2, Mail } from "lucide-react";
import { useState } from "react";

export function LoginForm({ linkError }: { linkError: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setState("sending");
    try {
      const response = await fetch("/api/aula/solicitar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "No pudimos enviar el enlace.");
      setState("sent");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos enviar el enlace.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="notice" role="status">
        <p style={{ margin: 0 }}>
          <strong>Revisa tu correo.</strong> Si {email} tiene un curso con nosotras, te enviamos un
          enlace para entrar. Vence en 20 minutos y sirve una sola vez. Si no llega, revisa la
          carpeta de spam.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="stack" style={{ maxWidth: "460px" }}>
      {linkError ? (
        <p className="field-error" role="alert">
          Ese enlace ya se usó o venció. Pide uno nuevo aquí abajo.
        </p>
      ) : null}
      <div className="field">
        <label htmlFor="aula-email">Correo con el que compraste</label>
        <input
          id="aula-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={event => setEmail(event.target.value)}
          placeholder="tucorreo@ejemplo.cl"
        />
        {error ? <p className="field-error">{error}</p> : null}
      </div>
      <button type="submit" className="primary-link" disabled={state === "sending"}>
        {state === "sending" ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
        Enviarme el enlace de ingreso
      </button>
      <p style={{ fontSize: ".82rem", opacity: 0.75, margin: 0 }}>
        No usas contraseña: te mandamos un enlace al correo cada vez que quieras entrar desde un
        dispositivo nuevo.
      </p>
    </form>
  );
}
