"use client";

import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics";
import { whatsappWithMessage } from "@/lib/site";

/** Donde el botón estorba o no corresponde: panel, aula, reserva y pagos. */
const HIDDEN_PREFIXES = ["/admin", "/aula", "/reservar", "/curso/pago"];
/** Páginas con barra fija propia (ya incluye WhatsApp): el botón flotante sobraría. */
const HIDDEN_EXACT = ["/", "/internacional"];

export function WhatsappFloat() {
  const pathname = usePathname();
  if (
    HIDDEN_EXACT.includes(pathname) ||
    HIDDEN_PREFIXES.some(prefix => pathname.startsWith(prefix))
  )
    return null;

  return (
    <a
      className="whatsapp-float"
      href={whatsappWithMessage("Hola, quiero agendar una hora para retiro de acrocordones.")}
      target="_blank"
      rel="noreferrer"
      aria-label="Escribir por WhatsApp"
      onClick={() => track({ name: "whatsapp_click", place: "flotante" })}
    >
      <MessageCircle size={22} aria-hidden="true" />
      <span>WhatsApp</span>
    </a>
  );
}
