"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { track } from "@/lib/analytics";

/** Barra fija abajo en el celular: el botón de reservar siempre a la mano, con el precio si existe. */
export function StickyBookingBar({
  href,
  label,
  priceLabel,
  whatsappHref,
}: {
  href: string;
  label: string;
  priceLabel?: string;
  whatsappHref?: string;
}) {
  return (
    <div className="sticky-bar" role="region" aria-label="Reservar">
      {whatsappHref ? (
        <a
          className="sticky-bar-wa"
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          aria-label="Escribir por WhatsApp"
          onClick={() => track({ name: "whatsapp_click", place: "barra" })}
        >
          <MessageCircle size={22} aria-hidden="true" />
        </a>
      ) : null}
      <Link className="sticky-bar-cta" href={href}>
        {label}
        {priceLabel ? <span> · {priceLabel}</span> : null}
      </Link>
    </div>
  );
}
