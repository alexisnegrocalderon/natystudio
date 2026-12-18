import { ArrowRight, Check, MessageCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDuration } from "@naty/shared";
import { FaqSection } from "@/components/FaqSection";
import { StickyBookingBar } from "@/components/StickyBookingBar";
import { priceLabel } from "@/components/ServiceCard";
import { faqContent } from "@/content/natyContent";
import {
  beforeAfterPhotos,
  chileLanding,
  portraitUrl,
  proofStats,
  testimonials,
} from "@/content/landingContent";
import { whatsappWithMessage } from "@/lib/site";

type LandingService = {
  slug: string;
  name: string;
  durationMin: number;
  priceClp: number;
};

/** Inicio comercial para Chile: una sola oferta, un solo botón (agendar) y prueba de confianza cuando hay datos reales. */
export function ChileLanding({ service }: { service: LandingService | null }) {
  const bookHref = service ? `/reservar?servicios=${service.slug}` : "/reservar";
  const hasPrice = (service?.priceClp ?? 0) > 0;
  const price = service ? priceLabel(service.priceClp) : "";
  const whatsapp = whatsappWithMessage(
    "Hola, quiero agendar una hora para retiro de acrocordones."
  );

  return (
    <div className="lc">
      <div className="lc-bar">{chileLanding.bar}</div>

      <section className="lc-hero">
        <div className="lc-hero-copy">
          <p className="lc-eyebrow">{chileLanding.eyebrow}</p>
          <h1>
            {chileLanding.title} <span>{chileLanding.highlight}</span>
          </h1>
          <p className="lc-lede">{chileLanding.lede}</p>
          <ul className="lc-checks">
            {chileLanding.checks.map(item => (
              <li key={item}>
                <i aria-hidden="true">
                  <Check size={14} />
                </i>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="lc-offer">
          {portraitUrl ? (
            <Image
              className="lc-portrait"
              src={portraitUrl}
              alt="Natalia Rodríguez"
              width={640}
              height={480}
            />
          ) : null}
          <div className="lc-offer-price">
            <strong>{hasPrice ? price : "Reserva tu evaluación"}</strong>
            {service ? <small>{formatDuration(service.durationMin)} de atención</small> : null}
          </div>
          <p className="lc-offer-note">{chileLanding.offerNote}</p>
          <Link className="lc-cta" href={bookHref}>
            Reservar mi hora ahora <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <a className="lc-wa" href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle size={18} aria-hidden="true" /> Preguntar por WhatsApp
          </a>
          <p className="lc-fine">{chileLanding.offerFine}</p>
        </div>
      </section>

      {proofStats.length > 0 ? (
        <section className="lc-proof" aria-label="Respaldo">
          {proofStats.map(stat => (
            <div key={stat.label}>
              <b>{stat.value}</b>
              {stat.label}
            </div>
          ))}
        </section>
      ) : null}

      {beforeAfterPhotos.length > 0 ? (
        <section className="lc-section">
          <h2>Resultados reales</h2>
          <div className="lc-ba">
            {beforeAfterPhotos.map(item => (
              <figure key={item.before}>
                <Image src={item.before} alt="Antes" width={400} height={400} />
                <Image src={item.after} alt="Después" width={400} height={400} />
                {item.caption ? <figcaption>{item.caption}</figcaption> : null}
              </figure>
            ))}
          </div>
          <p className="lc-fine">
            Imágenes publicadas con consentimiento informado de cada paciente.
          </p>
        </section>
      ) : null}

      <section className="lc-section lc-soft">
        <h2>Así de simple</h2>
        <div className="lc-steps">
          {chileLanding.steps.map((step, index) => (
            <div key={step.title}>
              <i>{index + 1}</i>
              <p>
                <b>{step.title}</b>
                {step.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {testimonials.length > 0 ? (
        <section className="lc-section">
          <h2>Lo que dicen ellas</h2>
          {testimonials.map(item => (
            <blockquote className="lc-quote" key={item.quote}>
              <span aria-hidden="true">★★★★★</span>“{item.quote}”<cite>— {item.author}</cite>
            </blockquote>
          ))}
        </section>
      ) : null}

      <section className="lc-section">
        <div className="lc-guarantee">
          <strong>{chileLanding.guarantee.title}</strong>
          <p>{chileLanding.guarantee.text}</p>
        </div>
      </section>

      <section className="lc-section">
        <h2>Preguntas que todas hacen</h2>
        <FaqSection items={faqContent.items} />
      </section>

      <section className="lc-section lc-final">
        <h2>¿Lista para tu evaluación?</h2>
        <Link className="lc-cta" href={bookHref}>
          Reservar mi hora ahora <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <p className="lc-fine">Atención presencial en Viña del Mar y Providencia.</p>
      </section>

      <StickyBookingBar
        href={bookHref}
        label="Reservar mi hora"
        priceLabel={hasPrice ? price : undefined}
        whatsappHref={whatsapp}
      />
    </div>
  );
}
