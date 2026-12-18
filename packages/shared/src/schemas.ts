import { z } from "zod";
import { APPOINTMENT_STATUSES, COURSE_PATH_MODES, SERVICE_KINDS } from "./constants";

/** Acepta formatos chilenos habituales (+56 9 1234 5678, 912345678, 22 123 4567)
 * y guarda sólo los dígitos con prefijo. La validación es deliberadamente
 * tolerante: rechazar un teléfono real cuesta una reserva perdida. */
export const phoneSchema = z
  .string()
  .trim()
  .min(8, "El teléfono es demasiado corto")
  .max(20, "El teléfono es demasiado largo")
  .refine(value => /^[+\d\s()-]+$/.test(value), "El teléfono contiene caracteres no válidos")
  .transform(value => value.replace(/[\s()-]/g, ""));

export const customerInputSchema = z.object({
  name: z.string().trim().min(2, "Necesitamos tu nombre").max(120),
  email: z.email("Revisa tu correo electrónico").trim().toLowerCase().max(320),
  phone: phoneSchema,
  notes: z.string().trim().max(1000).optional(),
});
export type CustomerInput = z.infer<typeof customerInputSchema>;

export const availabilityQuerySchema = z.object({
  /** Uno o más servicios combinados: la duración a reservar es la suma de todos. */
  serviceIds: z.array(z.number().int().positive()).min(1).max(10),
  locationId: z.number().int().positive(),
  /** Día inicial y final del rango consultado, en formato YYYY-MM-DD y en hora de Chile. */
  from: z.iso.date(),
  to: z.iso.date(),
});

/**
 * Origen de la visita (UTM, clics de anuncios). Lo arma el navegador y es sólo informativo: se
 * limita el largo de cada campo y nada de esto se usa para decidir precios ni permisos.
 */
export const attributionSchema = z.object({
  source: z.string().trim().max(120).optional(),
  medium: z.string().trim().max(120).optional(),
  campaign: z.string().trim().max(200).optional(),
  content: z.string().trim().max(200).optional(),
  term: z.string().trim().max(200).optional(),
  fbclid: z.string().trim().max(300).optional(),
  gclid: z.string().trim().max(300).optional(),
  landing: z.string().trim().max(300).optional(),
  referrer: z.string().trim().max(300).optional(),
});
export type Attribution = z.infer<typeof attributionSchema>;

export const createBookingSchema = z.object({
  serviceIds: z.array(z.number().int().positive()).min(1).max(10),
  locationId: z.number().int().positive(),
  /** Instante exacto de inicio en UTC (ISO 8601). Lo entrega `availability.getSlots`. */
  startsAt: z.iso.datetime(),
  customer: customerInputSchema,
  attribution: attributionSchema.optional(),
});
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const processPaymentSchema = z.object({
  publicId: z.string().trim().min(6).max(32),
  cancelToken: z.string().trim().min(10).max(64),
  kind: z.enum(["deposit", "full"]),
  /** Tal cual lo entrega el Payment Brick en `onSubmit`. */
  formData: z.object({
    token: z.string().min(10),
    payment_method_id: z.string().min(1),
    issuer_id: z.union([z.string(), z.number()]).optional(),
    installments: z.number().int().min(1).max(12).default(1),
    payer: z.object({
      email: z.email(),
      identification: z.object({ type: z.string(), number: z.string() }).optional(),
    }),
  }),
});
export type ProcessPaymentInput = z.infer<typeof processPaymentSchema>;

/** Compra de un curso: los datos de la alumna y lo que entrega el Payment Brick. El precio nunca viaja desde el navegador. */
export const coursePurchaseSchema = z.object({
  courseId: z.number().int().positive(),
  customer: z.object({
    name: z.string().trim().min(2, "Necesitamos tu nombre").max(120),
    email: z.email("Revisa tu correo electrónico").trim().toLowerCase().max(320),
    phone: phoneSchema.optional(),
  }),
  formData: processPaymentSchema.shape.formData,
});
export type CoursePurchaseInput = z.infer<typeof coursePurchaseSchema>;

/** Compra del curso en dólares con PayPal. El precio sale siempre del curso en la base, nunca del navegador. */
export const paypalPurchaseSchema = z.object({
  courseId: z.number().int().positive(),
  customer: coursePurchaseSchema.shape.customer,
  /** El curso es sólo para profesionales de la salud: se pide profesión y registro. */
  professional: z.object({
    profession: z.string().trim().min(2, "Indica tu profesión").max(80),
    license: z.string().trim().min(3, "Indica tu número de licencia o registro y quién lo emite").max(160),
  }),
  declaration: z.literal(true, { error: "Debes confirmar que eres profesional de la salud" }),
});
export type PaypalPurchaseInput = z.infer<typeof paypalPurchaseSchema>;

export const coursePurchaseStatusSchema = z.object({
  publicId: z.string().trim().min(10).max(32),
});

export const leadCaptureSchema = z.object({
  email: z.email().trim().toLowerCase().max(320),
  phone: phoneSchema.optional(),
  name: z.string().trim().max(120).optional(),
  serviceId: z.number().int().positive().optional(),
  step: z.string().trim().max(40),
  attribution: attributionSchema.optional(),
});

export const contactFormSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email("Revisa tu correo electrónico").trim().toLowerCase().max(320),
  phone: phoneSchema.optional(),
  message: z.string().trim().min(5, "Cuéntanos un poco más").max(2000),
  serviceId: z.number().int().positive().optional(),
  /** Campo trampa invisible: si un bot lo rellena, se descarta en silencio. */
  honeypot: z.string().max(200).optional(),
});

export const bookingLookupSchema = z.object({
  publicId: z.string().trim().min(6).max(32),
});

export const cancelBookingSchema = bookingLookupSchema.extend({
  /** Token que viaja en el enlace del correo; evita que un tercero cancele adivinando el publicId. */
  cancelToken: z.string().trim().min(10).max(64),
});

/* ------------------------------------------------------------------ admin */

export const serviceInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usa sólo minúsculas, números y guiones"),
  name: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().max(400),
  longDescription: z.string().trim().max(8000).optional(),
  kind: z.enum(SERVICE_KINDS).default("service"),
  durationMin: z.number().int().min(5).max(600),
  bufferMin: z.number().int().min(0).max(240).default(0),
  priceClp: z.number().int().min(0),
  /** % mínimo del precio que se puede cobrar como abono online. */
  depositPercent: z.number().int().min(1).max(100).default(60),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  imageUrl: z.url().max(500).optional().or(z.literal("")),
  metaTitle: z.string().trim().max(70).optional(),
  metaDescription: z.string().trim().max(160).optional(),
});
export type ServiceInput = z.infer<typeof serviceInputSchema>;

/* ------------------------------------------------------------------ cursos */

export const courseInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usa sólo minúsculas, números y guiones"),
  title: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().max(400).default(""),
  longDescription: z.string().trim().max(8000).optional(),
  /** Precio en CLP. En 0 el curso no se puede comprar todavía. */
  priceClp: z.number().int().min(0).max(10_000_000),
  /** Precio del curso online fuera de Chile, en centavos de USD. En 0 no se vende en dólares. */
  priceUsdCents: z.number().int().min(0).max(10_000_000).default(0),
  /** Meses de acceso desde la compra. Nulo = acceso de por vida. */
  accessMonths: z.number().int().min(1).max(120).nullable(),
  pathMode: z.enum(COURSE_PATH_MODES).default("hybrid"),
  /** Video de bienvenida (id del video en Bunny Stream). */
  welcomeVideoId: z.string().trim().max(64).optional().or(z.literal("")),
  imageUrl: z.url().max(500).optional().or(z.literal("")),
  active: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});
export type CourseInput = z.infer<typeof courseInputSchema>;

export const courseModuleInputSchema = z.object({
  courseId: z.number().int().positive(),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1000).default(""),
  imageUrl: z.url().max(500).optional().or(z.literal("")),
});
export type CourseModuleInput = z.infer<typeof courseModuleInputSchema>;

export const courseLessonInputSchema = z.object({
  moduleId: z.number().int().positive(),
  title: z.string().trim().min(2).max(140),
  /** Objetivo corto de la lección. */
  summary: z.string().trim().max(400).default(""),
  /** Texto de la lección (el capítulo del manual); párrafos separados por línea en blanco. */
  content: z.string().trim().max(40_000).default(""),
  /** Id del video en Bunny Stream; vacío = lección sin video. */
  videoId: z.string().trim().max(64).optional().or(z.literal("")),
  published: z.boolean().default(false),
});
export type CourseLessonInput = z.infer<typeof courseLessonInputSchema>;

export const courseLessonFileInputSchema = z.object({
  lessonId: z.number().int().positive(),
  title: z.string().trim().min(2).max(140),
  /** Cuándo usar este documento. */
  description: z.string().trim().max(600).default(""),
  /** Ruta exacta en Bunny Storage, p. ej. "MANUAL DEL CURSO/manual.pdf". */
  path: z.string().trim().min(3).max(500),
});
export type CourseLessonFileInput = z.infer<typeof courseLessonFileInputSchema>;

export const enrollStudentInputSchema = z.object({
  courseId: z.number().int().positive(),
  name: z.string().trim().min(2).max(120),
  email: z.email("Revisa el correo").trim().toLowerCase().max(320),
});

export const businessHoursInputSchema = z.object({
  locationId: z.number().int().positive(),
  entries: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        startMinute: z.number().int().min(0).max(1439),
        endMinute: z.number().int().min(1).max(1440),
      }),
    )
    .max(50)
    .refine(
      entries => entries.every(entry => entry.endMinute > entry.startMinute),
      "Cada tramo debe terminar después de empezar",
    ),
});

export const timeOffInputSchema = z
  .object({
    locationId: z.number().int().positive(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    reason: z.string().trim().max(200).optional(),
  })
  .refine(value => new Date(value.endsAt) > new Date(value.startsAt), {
    message: "El bloqueo debe terminar después de empezar",
    path: ["endsAt"],
  });

const dayStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido");

export const dateOverrideInputSchema = z.object({
  locationId: z.number().int().positive(),
  day: dayStringSchema,
  entries: z
    .array(
      z.object({
        startMinute: z.number().int().min(0).max(1439),
        endMinute: z.number().int().min(1).max(1440),
      }),
    )
    .max(10)
    .refine(
      entries => entries.every(entry => entry.endMinute > entry.startMinute),
      "Cada tramo debe terminar después de empezar",
    ),
});

export const dateOverrideListQuerySchema = z.object({
  locationId: z.number().int().positive(),
  from: dayStringSchema,
  to: dayStringSchema,
});

export const expenseInputSchema = z.object({
  description: z.string().trim().min(2).max(200),
  amountClp: z.number().int().positive(),
  category: z.string().trim().min(1).max(60),
  locationId: z.number().int().positive().nullable(),
  incurredAt: z.iso.datetime(),
});

export const financeSummaryQuerySchema = z.object({
  from: z.iso.datetime(),
  to: z.iso.datetime(),
});

export const draftEmailInputSchema = z.object({
  idea: z.string().trim().min(3).max(600),
  audience: z.enum(["clienta", "interesada"]),
  recipientName: z.string().trim().max(120).optional(),
});

export const draftServiceDescriptionInputSchema = z.object({
  name: z.string().trim().min(2).max(140),
  notes: z.string().trim().max(600).optional(),
  /** Base64 sin el prefijo "data:...;base64,". */
  photoBase64: z.string().max(6_000_000).optional(),
  photoMimeType: z.string().max(60).optional(),
});

export const schedulingSettingsInputSchema = z.object({
  slotGranularityMin: z.number().int().min(5).max(120),
  minLeadTimeHours: z.number().int().min(0).max(720),
  maxAdvanceDays: z.number().int().min(1).max(365),
  autoApprove: z.boolean(),
});

export const postInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usa sólo minúsculas, números y guiones"),
  title: z.string().trim().min(2).max(160),
  excerpt: z.string().trim().max(400),
  body: z.string().trim().min(1),
  coverImageUrl: z.url().max(500).optional().or(z.literal("")),
  metaTitle: z.string().trim().max(70).optional(),
  metaDescription: z.string().trim().max(160).optional(),
  published: z.boolean().default(false),
});

export const appointmentListQuerySchema = z.object({
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  status: z.array(z.enum(APPOINTMENT_STATUSES)).optional(),
});

export const rescheduleAppointmentSchema = z.object({
  id: z.number().int().positive(),
  startsAt: z.iso.datetime(),
});

/* --------------------------------------------------------------- clientas */

export const customerListQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  /** Id de la última clienta de la página anterior; se listan las siguientes. */
  cursor: z.number().int().positive().optional(),
  limit: z.number().int().min(1).max(100).default(30),
});

export const customerUpdateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  notes: z.string().trim().max(4000).optional(),
});

export const customerSendEmailSchema = z.object({
  id: z.number().int().positive(),
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(8000),
});

export const customerBroadcastSchema = z.object({
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(8000),
  /** Mismo texto de búsqueda del listado: vacío envía a todas las clientas. */
  filter: z.string().trim().max(200).optional(),
});

/* ------------------------------------------------------------------- auth */

export const adminLoginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1, "Ingresa tu contraseña"),
});

export const totpVerifySchema = z.object({
  challengeId: z.string().trim().min(10),
  /** Seis dígitos del autenticador, o un código de respaldo. */
  code: z.string().trim().min(6).max(16),
});

export const totpConfirmSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "El código son 6 dígitos"),
});

/**
 * La respuesta del navegador (`RegistrationResponseJSON`/`AuthenticationResponseJSON`
 * de @simplewebauthn/browser) es un objeto anidado con forma fija que ya valida
 * `@simplewebauthn/server` al verificarla — acá sólo se exige que llegue algo.
 */
export const webauthnRegistrationVerifySchema = z.object({
  response: z.unknown(),
  name: z.string().trim().min(1).max(80).default("Dispositivo"),
});

export const webauthnAuthenticationVerifySchema = z.object({
  challengeId: z.string().trim().min(10),
  response: z.unknown(),
});
