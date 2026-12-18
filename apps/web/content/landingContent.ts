/**
 * Textos y pruebas de confianza de las páginas pensadas para publicidad.
 *
 * Todo lo que sea un dato real (cifras, reseñas, fotos antes y después) empieza VACÍO a propósito:
 * la página sólo muestra una sección cuando tiene datos verdaderos, así nunca se publica algo inventado.
 * Para activarlas, llenar las listas de abajo con datos reales (y, en las fotos, con consentimiento).
 */

export type ProofStat = { value: string; label: string };
export type Testimonial = { quote: string; author: string };
export type BeforeAfter = { before: string; after: string; caption?: string };

/** Cifras reales, por ejemplo { value: "+300", label: "pacientes atendidas" }. Sin datos, no se muestra la franja. */
export const proofStats: ProofStat[] = [];

/** Reseñas reales con permiso de la paciente. Sin datos, no se muestra la sección. */
export const testimonials: Testimonial[] = [];

/** Fotos antes y después con consentimiento informado (rutas bajo /public o URLs). */
export const beforeAfterPhotos: BeforeAfter[] = [];

/** Retrato profesional de Naty (ruta bajo /public o URL). Vacío: se muestra sólo el texto. */
export const portraitUrl = process.env.NEXT_PUBLIC_PORTRAIT_URL ?? "";

export const chileLanding = {
  trust: "Reserva en línea y recibe la confirmación al instante por correo.",
  eyebrow: "Enfermera estética · Viña del Mar y Providencia",
  bar: "Reserva en 1 minuto · confirmación al instante",
  title: "Retiro de acrocordones",
  highlight: "seguro y personalizado",
  lede: "Atención presencial con enfermera estética: evaluación previa, técnica cuidadosa e indicaciones claras para después.",
  checks: [
    "Evaluación previa de tu caso",
    "Técnica segura y cuidadosa",
    "Confirmación por correo con todos los detalles",
  ],
  offerNote: "Reserva hoy y recibe la confirmación por correo",
  offerFine: "Puedes ver, cambiar o cancelar tu hora desde el correo de confirmación",
  steps: [
    { title: "Reserva en un minuto", text: "Eliges sede, día y hora disponibles." },
    {
      title: "Evaluación y retiro",
      text: "Revisamos tu caso y, si es adecuado, realizamos el procedimiento.",
    },
    {
      title: "Cuidados posteriores",
      text: "Recibes indicaciones personalizadas según la zona tratada.",
    },
  ],
  guarantee: {
    title: "Tu tranquilidad primero",
    text: "Cada atención parte por revisar tu caso. Si el procedimiento no es adecuado para ti, te orientamos antes de avanzar.",
  },
};

export const usaLanding = {
  badge: "Solo para profesionales de la salud",
  title: "Suma el retiro de acrocordones a",
  accent: "tu práctica.",
  lede: "Curso online de Naty, enfermera estética: la técnica, los criterios de atención y el enfoque práctico, con acceso desde tu celular o computador.",
  includesTitle: "Lo que incluye el curso",
  includes: [
    { title: "Manual profesional", text: "Lecciones por capítulo, para estudiar a tu ritmo." },
    { title: "Videos de casos reales", text: "Demostraciones paso a paso de la técnica." },
    { title: "Kit de documentos clínicos", text: "Formatos listos para imprimir y usar." },
    { title: "Práctica de pulso guiada", text: "Ejercicio guiado «Suelta tu mano»." },
  ],
  steps: [
    { title: "Te inscribes", text: "Completas tus datos y tu licencia profesional." },
    { title: "Pagas con PayPal o tarjeta", text: "Pago único y seguro en dólares." },
    { title: "Recibes tu acceso", text: "Te llega un correo con el botón para entrar al aula." },
  ],
  faq: [
    {
      question: "¿Quién puede inscribirse?",
      answer:
        "El curso es solo para profesionales de la salud. Al inscribirte declaras tu profesión y tu número de licencia, y que usarás el contenido dentro del alcance de tu licencia.",
    },
    {
      question: "¿Cómo se paga?",
      answer: "Con PayPal o tarjeta, en un pago único en dólares. No hay cuotas ocultas.",
    },
    {
      question: "¿Cuánto tiempo tengo acceso?",
      answer: "El tiempo de acceso se indica en la ficha del curso, y tu avance queda guardado.",
    },
    {
      question: "¿El curso reemplaza mi formación o mi licencia?",
      answer:
        "No. Es material educativo: no reemplaza la evaluación ni el diagnóstico médico, las instrucciones del fabricante del equipo ni la normativa vigente de tu estado.",
    },
  ],
};
