import { ArrowUpRight, Check, MessageCircle, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDuration } from "@naty/shared";
import { ClosingCta } from "@/components/ClosingCta";
import { FaqSection } from "@/components/FaqSection";
import { HeroVideoBackground } from "@/components/HeroVideoBackground";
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

/**
 * Inicio para Chile: estructura comercial (una oferta, un botón, precio a la vista y barra fija en el
 * celular) con la estética de la marca (video de fondo, serif con cursiva rosada, botones redondeados).
 */
export function ChileLanding({ service }: { service: LandingService | null }) {
  const bookHref = service ? `/reservar?servicios=${service.slug}` : "/reservar";
  const hasPrice = (service?.priceClp ?? 0) > 0;
  const price = service ? priceLabel(service.priceClp) : "";
  const whatsapp = whatsappWithMessage(
    "Hola, quiero agendar una hora para retiro de acrocordones."
  );

  return (
    <div className="lc">
      <section className="hero lc-hero">
        <HeroVideoBackground />

        <div className="lc-hero-inner">
          <div className="lc-hero-copy reveal-up">
            <Image
              src="/logo-white.png"
              alt="Natalia Rodríguez Studio"
              width={1519}
              height={572}
              priority
              className="hero-logo"
            />
            <p className="eyebrow">
              <span className="eyebrow-dot" />
              {chileLanding.eyebrow}
            </p>
            <h1>
              {chileLanding.title} <em>{chileLanding.accent}</em>
            </h1>
            <p className="lc-kicker">{chileLanding.highlight}</p>
            <p className="lc-lede">{chileLanding.lede}</p>
            <ul className="lc-checks">
              {chileLanding.checks.map(item => (
                <li key={item}>
                  <Check size={16} aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="lc-offer reveal-up delay-1">
            {portraitUrl ? (
              <Image
                className="lc-portrait"
                src={portraitUrl}
                alt="Natalia Rodríguez"
                width={640}
                height={480}
              />
            ) : null}
            <p className="lc-offer-label">
              {hasPrice ? "Valor de la atención" : "Tu primera atención"}
            </p>
            <div className="lc-offer-price">
              <strong>{hasPrice ? price : "Evaluación y retiro"}</strong>
              {service ? <span>{formatDuration(service.durationMin)}</span> : null}
            </div>
            <p className="lc-offer-note">{chileLanding.offerNote}</p>
            <Link className="primary-link lc-offer-cta" href={bookHref}>
              Reservar mi hora <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <a className="ghost-link lc-offer-wa" href={whatsapp} target="_blank" rel="noreferrer">
              <MessageCircle size={17} aria-hidden="true" /> Preguntar por WhatsApp
            </a>
            <p className="lc-fine">{chileLanding.offerFine}</p>
          </div>
        </div>
      </section>

      <p className="lc-trust">
        <ShieldCheck size={18} aria-hidden="true" /> {chileLanding.trust}
      </p>

      {proofStats.length > 0 ? (
        <section className="lc-proof reveal-up" aria-label="Respaldo">
          {proofStats.map(stat => (
            <div key={stat.label}>
              <b>{stat.value}</b>
              <span>{stat.label}</span>
            </div>
          ))}
        </section>
      ) : null}

      <section className="lc-section reveal-up">
        <p className="eyebrow">Cómo funciona</p>
        <h2>
          Así de <em>simple.</em>
        </h2>
        <div className="lc-steps">
          {chileLanding.steps.map((step, index) => (
            <div key={step.title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <b>{step.title}</b>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {beforeAfterPhotos.length > 0 ? (
        <section className="lc-section reveal-up">
          <p className="eyebrow">Resultados</p>
          <h2>
            Casos <em>reales.</em>
          </h2>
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

      {testimonials.length > 0 ? (
        <section className="lc-section reveal-up">
          <p className="eyebrow">Testimonios</p>
          <h2>
            Lo que dicen <em>ellas.</em>
          </h2>
          <div className="lc-quotes">
            {testimonials.map(item => (
              <blockquote className="lc-quote" key={item.quote}>
                “{item.quote}”<cite>{item.author}</cite>
              </blockquote>
            ))}
          </div>
        </section>
      ) : null}

      <section className="lc-section reveal-up">
        <div className="lc-guarantee">
          <ShieldCheck size={26} aria-hidden="true" />
          <h2>
            Tu tranquilidad <em>primero.</em>
          </h2>
          <p>{chileLanding.guarantee.text}</p>
        </div>
      </section>

      <section className="lc-section reveal-up">
        <p className="eyebrow">{faqContent.eyebrow}</p>
        <h2>
          {faqContent.title} <em>{faqContent.accent}</em>
        </h2>
        <FaqSection items={faqContent.items} />
      </section>

      <ClosingCta
        eyebrow="Reserva en línea"
        title="¿Lista para tu"
        accent="evaluación?"
        description="Elige sede, día y hora. Atención presencial en Viña del Mar y Providencia."
        action="Reservar mi hora"
        href={bookHref}
      />

      <StickyBookingBar
        href={bookHref}
        label="Reservar mi hora"
        priceLabel={hasPrice ? price : undefined}
        whatsappHref={whatsapp}
      />
    </div>
  );
}
