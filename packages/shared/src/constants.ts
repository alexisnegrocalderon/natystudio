/** Zona horaria operativa del negocio. Chile aplica horario de verano, así que
 * todo instante se guarda en UTC y sólo se convierte a esta zona al mostrarlo. */
export const BUSINESS_TIMEZONE = "America/Santiago";

/** Nombre de la cookie de sesión del panel de administración. */
export const ADMIN_SESSION_COOKIE = "naty_admin_session";

export const UNAUTHED_ERR_MSG = "Necesitas iniciar sesión (10001)";
export const NOT_ADMIN_ERR_MSG = "No tienes permisos para esta acción (10002)";

export const APPOINTMENT_STATUSES = [
  /** Reservada, esperando el pago. Sólo se usa con los pagos activados. */
  "pending_payment",
  /** Reservada, esperando que Naty la confirme. */
  "pending_approval",
  "confirmed",
  "cancelled",
  "completed",
  "no_show",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Estados que ocupan el horario y por tanto participan del control de solapamiento. */
export const BLOCKING_APPOINTMENT_STATUSES = [
  "pending_payment",
  "pending_approval",
  "confirmed",
] as const satisfies readonly AppointmentStatus[];

export const SERVICE_KINDS = ["service", "course"] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];

/** Cómo recorre la alumna el curso: ruta guiada, híbrido o biblioteca libre. */
export const COURSE_PATH_MODES = ["guided", "hybrid", "library"] as const;
export type CoursePathMode = (typeof COURSE_PATH_MODES)[number];

export const ENROLLMENT_STATUSES = ["active", "revoked"] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

/** Cookie de sesión de las alumnas del aula. */
export const STUDENT_SESSION_COOKIE = "naty_student_session";

/** Dispositivos simultáneos por alumna (el plan habla de 2–3). */
export const MAX_STUDENT_DEVICES = 3;

export const PAYMENT_KINDS = ["deposit", "full", "balance"] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export const PAYMENT_STATUSES = ["pending", "approved", "rejected", "refunded", "cancelled"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const EMAIL_JOB_KINDS = [
  "booking_received",
  "booking_confirmed",
  "reminder_24h",
  "reminder_2h",
  "rescheduled",
  "cancelled",
  "admin_new_booking",
  /** Comprobante del abono o del pago total hecho en línea. */
  "payment_received",
  /** Correo escrito a mano por Naty desde la ficha de una clienta. */
  "manual_message",
] as const;
export type EmailJobKind = (typeof EMAIL_JOB_KINDS)[number];

/**
 * Comisiones que se suman aparte del precio de un servicio al pagar en
 * línea: el ~2.8% que Mercado Pago descuenta por procesar el cobro (no hay
 * forma de conocer el monto exacto por adelantado, varía por medio de pago)
 * más el 1.5% fijo de la plataforma. A Naty le llega el precio completo del
 * servicio — quien paga estas comisiones es la clienta, como un cargo
 * separado ("gastos por servicio").
 */
export const MP_ESTIMATED_PROCESSING_FEE_PERCENT = 2.8;
export const PLATFORM_FEE_PERCENT = 1.5;

/** Días de la semana como los guarda `businessHours.weekday` (0 = domingo, igual que `Date#getDay`). */
export const WEEKDAY_LABELS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;
