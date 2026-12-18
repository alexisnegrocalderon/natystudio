import { ArrowRight, MessageCircle, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatUsd } from "@naty/shared";
import { FaqSection } from "@/components/FaqSection";
import { StickyBookingBar } from "@/components/StickyBookingBar";
import { portraitUrl, proofStats, testimonials, usaLanding } from "@/content/landingContent";
import { whatsappWithMessage } from "@/lib/site";

type LandingCourse = {
  slug: string;
  title: string;
  priceUsdCents: number;
  accessMonths: number | null;
};

/** Portada para visitas de fuera de Chile: el curso online, en dólares, sólo para profesionales de la salud. */
export function UsaLanding({ course }: { course: LandingCourse | null }) {
  const open = Boolean(course && course.priceUsdCents > 0);
  const href = course ? `/curso/${course.slug}` : "/curso";
  const price = open && course ? formatUsd(course.priceUsdCents) : "";
  const whatsapp = whatsappWithMessage(
    "Hola, quiero información del curso online de retiro de acrocordones."
  );

  return (
    <div className="lu">
      <section className="lu-hero">
        <span className="lu-badge">
          <ShieldCheck size={14} aria-hidden="true" /> {usaLanding.badge}
        </span>
        <h1>
          {usaLanding.title} <em>{usaLanding.accent}</em>
        </h1>
        <p className="lu-lede">{usaLanding.lede}</p>
        {open ? (
          <Link className="lu-cta" href={href}>
            Quiero inscribirme · {price} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ) : (
          <a className="lu-cta" href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle size={18} aria-hidden="true" /> Escríbenos para inscribirte
          </a>
        )}
        {portraitUrl ? (
          <Image
            className="lu-portrait"
            src={portraitUrl}
            alt="Natalia Rodríguez"
            width={640}
            height={720}
          />
        ) : null}
      </section>

      {proofStats.length > 0 ? (
        <section className="lu-stats" aria-label="Respaldo">
          {proofStats.map(stat => (
            <div key={stat.label}>
              <b>{stat.value}</b>
              <span>{stat.label}</span>
            </div>
          ))}
        </section>
      ) : null}

      <section className="lu-section">
        <p className="lu-k">{usaLanding.includesTitle}</p>
        <h2>Formación práctica, a tu ritmo.</h2>
        {usaLanding.includes.map((item, index) => (
          <div className="lu-card" key={item.title}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <b>{item.title}</b>
            {item.text}
          </div>
        ))}
      </section>

      {open ? (
        <div className="lu-price">
          <div>
            <small>Curso online · pago único</small>
            <b>{price}</b>
          </div>
          <Link className="lu-price-btn" href={href}>
            Inscribirme
          </Link>
        </div>
      ) : null}

      <section className="lu-section">
        <p className="lu-k">Cómo funciona</p>
        <h2>Tres pasos.</h2>
        {usaLanding.steps.map((step, index) => (
          <div className="lu-card" key={step.title}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <b>{step.title}</b>
            {step.text}
          </div>
        ))}
      </section>

      {testimonials.length > 0 ? (
        <section className="lu-section">
          <p className="lu-k">Testimonios</p>
          <h2>Lo que dicen.</h2>
          {testimonials.map(item => (
            <blockquote className="lu-quote" key={item.quote}>
              “{item.quote}”<cite>{item.author}</cite>
            </blockquote>
          ))}
        </section>
      ) : null}

      <section className="lu-section lu-faq">
        <p className="lu-k">Dudas</p>
        <h2>Antes de inscribirte.</h2>
        <FaqSection items={usaLanding.faq} />
      </section>

      <p className="lu-disclaimer">
        Material educativo para profesionales de la salud. No reemplaza la evaluación ni el
        diagnóstico médico, las instrucciones del fabricante del equipo ni la normativa vigente.
      </p>

      <StickyBookingBar
        href={open ? href : "/curso"}
        label={open ? "Inscribirme" : "Ver el curso"}
        priceLabel={open ? price : undefined}
        whatsappHref={whatsapp}
      />
    </div>
  );
}
