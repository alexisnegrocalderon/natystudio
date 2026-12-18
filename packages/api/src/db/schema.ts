import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import {
  APPOINTMENT_STATUSES,
  type Attribution,
  COURSE_PATH_MODES,
  EMAIL_JOB_KINDS,
  ENROLLMENT_STATUSES,
  PAYMENT_KINDS,
  PAYMENT_STATUSES,
  SERVICE_KINDS,
} from "@naty/shared";

/**
 * Todas las marcas de tiempo usan `withTimezone` (timestamptz). Chile cambia la
 * hora dos veces al año: guardar instantes absolutos y convertir sólo al mostrar
 * es lo que evita que las citas se corran una hora en cada cambio.
 */
const instant = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const roleEnum = pgEnum("role", ["user", "admin"]);
export const serviceKindEnum = pgEnum("service_kind", SERVICE_KINDS);
export const appointmentStatusEnum = pgEnum("appointment_status", APPOINTMENT_STATUSES);
export const paymentKindEnum = pgEnum("payment_kind", PAYMENT_KINDS);
export const paymentStatusEnum = pgEnum("payment_status", PAYMENT_STATUSES);
export const emailJobKindEnum = pgEnum("email_job_kind", EMAIL_JOB_KINDS);
export const coursePathModeEnum = pgEnum("course_path_mode", COURSE_PATH_MODES);
export const enrollmentStatusEnum = pgEnum("enrollment_status", ENROLLMENT_STATUSES);
export const emailJobStatusEnum = pgEnum("email_job_status", ["pending", "sent", "failed"]);

/* ------------------------------------------------------------------ users */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  name: text("name"),
  role: roleEnum("role").notNull().default("user"),
  /** Hash bcrypt. Nulo mientras la cuenta no tenga contraseña asignada. */
  passwordHash: varchar("password_hash", { length: 120 }),
  /** Secreto TOTP en base32. Se guarda sólo tras confirmar el primer código. */
  totpSecret: varchar("totp_secret", { length: 120 }),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  /** Códigos de respaldo hasheados, uno por elemento. Se consumen al usarse. */
  backupCodes: text("backup_codes").array(),
  failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
  lockedUntil: instant("locked_until"),
  lastSignedIn: instant("last_signed_in"),
  createdAt: instant("created_at").notNull().defaultNow(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

/* --------------------------------------------------------------- services */

export const services = pgTable(
  "services",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    name: varchar("name", { length: 140 }).notNull(),
    shortDescription: text("short_description").notNull().default(""),
    longDescription: text("long_description"),
    kind: serviceKindEnum("kind").notNull().default("service"),
    durationMin: integer("duration_min").notNull(),
    /** Minutos de preparación/limpieza que quedan bloqueados después de la cita. */
    bufferMin: integer("buffer_min").notNull().default(0),
    /** Montos en pesos chilenos, siempre enteros: el CLP no tiene decimales. */
    priceClp: integer("price_clp").notNull().default(0),
    /** % mínimo del precio que se puede cobrar como abono online (1-100). */
    depositPercent: integer("deposit_percent").notNull().default(60),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    imageUrl: varchar("image_url", { length: 500 }),
    metaTitle: varchar("meta_title", { length: 70 }),
    metaDescription: varchar("meta_description", { length: 160 }),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [index("services_active_sort_idx").on(table.active, table.sortOrder)],
);

/* ----------------------------------------------------------------- sedes */

/**
 * Naty atiende en más de una dirección física. `businessHours`/`timeOff`
 * cuelgan de acá porque cada sede puede tener sus propios días/horarios;
 * `appointments` también referencia una sede (para mostrarla y armar el
 * .ics), pero eso NO participa en el chequeo de solapamiento de citas —
 * sigue siendo una sola persona, no puede estar en dos sedes a la vez, así
 * que ese constraint se mantiene global entre sedes a propósito.
 */
export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  name: varchar("name", { length: 140 }).notNull(),
  city: varchar("city", { length: 120 }).notNull(),
  region: varchar("region", { length: 120 }).notNull(),
  /** Puede quedar vacío hasta que Naty confirme la dirección exacta. */
  streetAddress: varchar("street_address", { length: 240 }).notNull().default(""),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  /** Si es nulo, el sitio usa el WhatsApp general del negocio. */
  whatsapp: varchar("whatsapp", { length: 200 }),
  /** Nota corta opcional, ej. "Atiende martes y miércoles". */
  note: varchar("note", { length: 200 }),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: instant("created_at").notNull().defaultNow(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------ horarios y bloqueos */

export const businessHours = pgTable(
  "business_hours",
  {
    id: serial("id").primaryKey(),
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    /** 0 = domingo, igual que `Date#getDay`. */
    weekday: smallint("weekday").notNull(),
    /** Minutos desde medianoche en hora de Chile. 540 = 09:00. */
    startMinute: integer("start_minute").notNull(),
    endMinute: integer("end_minute").notNull(),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("business_hours_location_weekday_idx").on(table.locationId, table.weekday)],
);

export const timeOff = pgTable(
  "time_off",
  {
    id: serial("id").primaryKey(),
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    startsAt: instant("starts_at").notNull(),
    endsAt: instant("ends_at").notNull(),
    reason: varchar("reason", { length: 200 }),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("time_off_range_idx").on(table.startsAt, table.endsAt)],
);

/**
 * Excepciones puntuales a la plantilla semanal de una sede: para una fecha
 * concreta con filas acá, esas filas REEMPLAZAN por completo el horario de
 * ese día (no se combinan con `businessHours`). Pensado para sedes sin
 * patrón fijo, donde Naty abre horas sueltas fecha por fecha en vez de
 * mantener un horario semanal recurrente.
 */
export const dateOverrides = pgTable(
  "date_overrides",
  {
    id: serial("id").primaryKey(),
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD en hora de Chile, mismo formato que usa el resto de la agenda. */
    day: varchar("day", { length: 10 }).notNull(),
    startMinute: integer("start_minute").notNull(),
    endMinute: integer("end_minute").notNull(),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("date_overrides_location_day_idx").on(table.locationId, table.day)],
);

/** Fila única (id = 1) con la configuración global de la agenda. */
export const schedulingSettings = pgTable("scheduling_settings", {
  id: integer("id").primaryKey().default(1),
  /** Cada cuántos minutos se ofrece un horario de inicio. */
  slotGranularityMin: integer("slot_granularity_min").notNull().default(30),
  /** Antelación mínima para reservar, en horas. */
  minLeadTimeHours: integer("min_lead_time_hours").notNull().default(12),
  /** Hasta cuántos días hacia adelante se puede reservar. */
  maxAdvanceDays: integer("max_advance_days").notNull().default(60),
  /** Si está activo, la reserva queda confirmada sin que Naty la apruebe. */
  autoApprove: boolean("auto_approve").notNull().default(false),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

/* -------------------------------------------------------------- customers */

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  notes: text("notes"),
  createdAt: instant("created_at").notNull().defaultNow(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

/* ----------------------------------------------------------- appointments */

export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    /** Identificador corto y no adivinable que va en las URLs públicas. */
    publicId: varchar("public_id", { length: 32 }).notNull().unique(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    /**
     * Primer servicio elegido — se mantiene para que todo el código que ya
     * hace join con `services` para mostrar un solo nombre (agenda,
     * dashboard, .ics, emails, exports) siga andando sin reescribirse.
     * `appointmentServices` (más abajo) es la fuente de verdad para el
     * listado completo cuando la reserva combina más de un servicio.
     */
    serviceId: integer("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    /**
     * Sólo para mostrar/filtrar y armar el .ics — el chequeo de solapamiento
     * (más abajo, constraint de exclusión) es global entre sedes a propósito.
     */
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "restrict" }),
    startsAt: instant("starts_at").notNull(),
    endsAt: instant("ends_at").notNull(),
    /**
     * Fin del bloqueo real = endsAt + buffer del servicio. El constraint de
     * exclusión trabaja sobre este campo para que el tiempo de limpieza también
     * quede protegido frente a otra reserva.
     */
    blockedUntil: instant("blocked_until").notNull(),
    status: appointmentStatusEnum("status").notNull().default("pending_approval"),
    priceClp: integer("price_clp").notNull(),
    amountPaidClp: integer("amount_paid_clp").notNull().default(0),
    /** Autoriza cancelar o reagendar desde el enlace del correo. */
    cancelToken: varchar("cancel_token", { length: 64 }).notNull(),
    customerNotes: text("customer_notes"),
    /** Origen de la visita que reservó (UTM, anuncio). Informativo: sirve para saber qué publicidad vende. */
    attribution: jsonb("attribution").$type<Attribution>(),
    adminNotes: text("admin_notes"),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [
    index("appointments_starts_at_idx").on(table.startsAt),
    index("appointments_status_starts_at_idx").on(table.status, table.startsAt),
    index("appointments_customer_idx").on(table.customerId),
  ],
);

/**
 * Un servicio por fila, incluido el primero (no sólo los "extra") — así el
 * precio/duración total de una reserva sale siempre de sumar esta tabla, sin
 * casos especiales entre "el servicio principal" y "los adicionales". Los
 * valores quedan congelados al momento de reservar (snapshot): si Naty
 * después cambia el precio o el % de abono de un servicio, las reservas ya
 * hechas no se ven afectadas.
 */
export const appointmentServices = pgTable(
  "appointment_services",
  {
    id: serial("id").primaryKey(),
    appointmentId: integer("appointment_id")
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    serviceId: integer("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    priceClp: integer("price_clp").notNull(),
    depositPercent: integer("deposit_percent").notNull(),
    durationMin: integer("duration_min").notNull(),
    bufferMin: integer("buffer_min").notNull(),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("appointment_services_appointment_idx").on(table.appointmentId)],
);

/* --------------------------------------------------------------- payments */

/**
 * Creada desde ahora aunque Mercado Pago siga apagado: tener el esquema listo
 * evita una migración de datos cuando lleguen las credenciales.
 */
export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    appointmentId: integer("appointment_id")
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    /** Identificador del pago en Mercado Pago. Único: hace idempotente el webhook. */
    externalId: varchar("external_id", { length: 64 }).unique(),
    kind: paymentKindEnum("kind").notNull(),
    status: paymentStatusEnum("status").notNull().default("pending"),
    /** Monto realmente cobrado a la clienta: precio del servicio + comisiones. */
    amountClp: integer("amount_clp").notNull(),
    /**
     * Parte de `amountClp` que corresponde a comisiones (Mercado Pago +
     * plataforma), no al servicio en sí. `amountClp - feeClp` es lo que le
     * corresponde a Naty — eso es lo que se suma a `appointments.amount_paid_clp`,
     * para que el dashboard de Ventas siga leyendo sólo su parte.
     */
    feeClp: integer("fee_clp").notNull().default(0),
    rawPayload: text("raw_payload"),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [
    index("payments_appointment_idx").on(table.appointmentId),
    /** El reconciliador del cron busca por aquí los pagos "pending" que llevan rato sin novedad. */
    index("payments_status_updated_idx").on(table.status, table.updatedAt),
  ],
);

/**
 * Cuenta de Mercado Pago de Naty conectada por OAuth (marketplace/split de
 * pagos). Fila única a propósito, igual que `scheduling_settings`: hoy sólo
 * hay un negocio en el sitio. El día que exista multi-negocio, pasar esto a
 * una fila por negocio es un cambio acotado sobre esta misma tabla. Sin fila
 * (o con `sellerAccessToken` vacío), el paso de pago del sitio no se muestra.
 */
export const mercadoPagoConnection = pgTable("mercado_pago_connection", {
  id: integer("id").primaryKey().default(1),
  sellerAccessToken: varchar("seller_access_token", { length: 300 }).notNull(),
  sellerRefreshToken: varchar("seller_refresh_token", { length: 300 }).notNull(),
  sellerUserId: varchar("seller_user_id", { length: 60 }).notNull(),
  sellerEmail: varchar("seller_email", { length: 320 }),
  /**
   * Llave pública de la cuenta conectada. El formulario de pago tiene que
   * tokenizar la tarjeta con ESTA llave: un token creado con la llave de otra
   * cuenta no sirve para cobrar con el access token de Naty.
   */
  sellerPublicKey: varchar("seller_public_key", { length: 300 }),
  connectedAt: instant("connected_at").notNull().defaultNow(),
  tokenExpiresAt: instant("token_expires_at").notNull(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

/* ----------------------------------------------------------- sale_events */

/**
 * Cola de ventas por informar al panel de ANC. Un evento por (pago, tipo): se
 * guarda el cuerpo exacto ya congelado para que el reintento firme lo mismo
 * que se encoló, y se envía desde el cron o apenas se aprueba el pago. Si el
 * panel no responde, el evento espera con espera creciente; nunca se pierde.
 */
export const saleEvents = pgTable(
  "sale_events",
  {
    id: serial("id").primaryKey(),
    /** Venta de una reserva. Exactamente uno de `paymentId` y `coursePaymentId` está lleno. */
    paymentId: integer("payment_id").references(() => payments.id, { onDelete: "cascade" }),
    /** Venta de un curso. */
    coursePaymentId: integer("course_payment_id").references(() => coursePayments.id, { onDelete: "cascade" }),
    /** "paid" o "refunded": coincide con el `status` del contrato de eventos. */
    kind: varchar("kind", { length: 20 }).notNull(),
    payload: text("payload").notNull(),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    nextAttemptAt: instant("next_attempt_at").notNull().defaultNow(),
    sentAt: instant("sent_at"),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [
    uniqueIndex("sale_events_payment_kind_key").on(table.paymentId, table.kind),
    uniqueIndex("sale_events_course_payment_kind_key").on(table.coursePaymentId, table.kind),
    index("sale_events_pending_idx").on(table.sentAt, table.nextAttemptAt),
    check(
      "sale_events_one_source",
      sql`(${table.paymentId} IS NOT NULL) <> (${table.coursePaymentId} IS NOT NULL)`,
    ),
  ],
);

/* -------------------------------------------------------------- expenses */

export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    description: varchar("description", { length: 200 }).notNull(),
    amountClp: integer("amount_clp").notNull(),
    /** Texto libre (arriendo, insumos, marketing, otro...): sólo agrupa en la
     *  vista de Ventas, no hay lógica de negocio atada a categorías fijas. */
    category: varchar("category", { length: 60 }).notNull().default("otro"),
    /** Nulo si el gasto no es de una sede en particular (ej. marketing general). */
    locationId: integer("location_id").references(() => locations.id, { onDelete: "set null" }),
    incurredAt: instant("incurred_at").notNull(),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("expenses_incurred_at_idx").on(table.incurredAt)],
);

/* -------------------------------------------------------------- emailJobs */

export const emailJobs = pgTable(
  "email_jobs",
  {
    id: serial("id").primaryKey(),
    appointmentId: integer("appointment_id").references(() => appointments.id, {
      onDelete: "cascade",
    }),
    kind: emailJobKindEnum("kind").notNull(),
    recipient: varchar("recipient", { length: 320 }).notNull(),
    scheduledFor: instant("scheduled_for").notNull(),
    sentAt: instant("sent_at"),
    status: emailJobStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    /**
     * Asunto y cuerpo en JSON para los correos que no nacen de una cita (mensajes
     * manuales o campañas desde la ficha de una clienta). Nulo para el resto.
     */
    payload: text("payload"),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [
    index("email_jobs_pending_idx").on(table.status, table.scheduledFor),
    /** Un mismo aviso no se encola dos veces para la misma cita. */
    uniqueIndex("email_jobs_appointment_kind_key").on(table.appointmentId, table.kind),
  ],
);

/* ------------------------------------------------------------------ posts */

export const posts = pgTable(
  "posts",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    title: varchar("title", { length: 160 }).notNull(),
    excerpt: text("excerpt").notNull().default(""),
    body: text("body").notNull(),
    coverImageUrl: varchar("cover_image_url", { length: 500 }),
    metaTitle: varchar("meta_title", { length: 70 }),
    metaDescription: varchar("meta_description", { length: 160 }),
    publishedAt: instant("published_at"),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [index("posts_published_idx").on(table.publishedAt)],
);

/* ------------------------------------------------------------------ leads */

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    email: varchar("email", { length: 320 }).notNull(),
    name: varchar("name", { length: 120 }),
    phone: varchar("phone", { length: 20 }),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
    /** Último paso del embudo alcanzado antes de abandonar. */
    step: varchar("step", { length: 40 }).notNull(),
    /** Origen de la visita la primera vez que dejó su correo. */
    attribution: jsonb("attribution").$type<Attribution>(),
    convertedAt: instant("converted_at"),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [
    index("leads_email_idx").on(table.email),
    /**
     * Misma persona interesada en el mismo servicio: se actualiza el registro en
     * vez de acumular una fila nueva cada vez que retoma el embudo.
     */
    uniqueIndex("leads_email_service_key").on(table.email, table.serviceId),
  ],
);

/**
 * Recordatorio a quien dejó una reserva sin terminar. Va en tablas aparte (en vez de columnas en
 * `leads` o `scheduling_settings`) para que desplegar antes de correr la migración no rompa las consultas
 * que ya existen: se crean con `IF NOT EXISTS` al primer uso.
 */
export const reminderSettings = pgTable("reminder_settings", {
  id: integer("id").primaryKey().default(1),
  abandonedEnabled: boolean("abandoned_enabled").notNull().default(true),
  /** Cuántas horas después de dejar la reserva se manda el recordatorio. */
  abandonedDelayHours: integer("abandoned_delay_hours").notNull().default(24),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

/** Un recordatorio como máximo por contacto: la fila existe si ya se le avisó. */
export const leadReminders = pgTable("lead_reminders", {
  leadId: integer("lead_id")
    .primaryKey()
    .references(() => leads.id, { onDelete: "cascade" }),
  sentAt: instant("sent_at").notNull().defaultNow(),
});

/* ------------------------------------------------------- sesiones de login */

/** Desafío intermedio entre la contraseña correcta y el segundo factor. */
export const totpChallenges = pgTable("totp_challenges", {
  id: varchar("id", { length: 40 }).primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: instant("expires_at").notNull(),
  createdAt: instant("created_at").notNull().defaultNow(),
});

/**
 * Una credencial de passkey (Face ID/Touch ID/Windows Hello) por dispositivo
 * registrado. `id` es el ID de credencial que entrega el navegador
 * (base64url), único globalmente — sirve de clave primaria directamente.
 */
export const webauthnCredentials = pgTable("webauthn_credentials", {
  id: varchar("id", { length: 400 }).primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  publicKey: text("public_key").notNull(),
  /** Contador anti-clonación: debe crecer en cada uso, nunca repetirse. */
  counter: integer("counter").notNull().default(0),
  deviceType: varchar("device_type", { length: 40 }).notNull(),
  backedUp: boolean("backed_up").notNull().default(false),
  transports: text("transports").array(),
  /** Nombre elegido al registrar (ej. "iPhone de Naty"), para listarlas en Ajustes. */
  name: varchar("name", { length: 80 }).notNull().default("Dispositivo"),
  lastUsedAt: instant("last_used_at"),
  createdAt: instant("created_at").notNull().defaultNow(),
});

/**
 * Desafío intermedio del registro/autenticación WebAuthn (el "challenge"
 * que exige el estándar). `userId` es nulo durante la autenticación
 * usernameless: recién se sabe qué usuario fue una vez que el navegador
 * responde con una credencial ya registrada.
 */
export const webauthnChallenges = pgTable("webauthn_challenges", {
  id: varchar("id", { length: 40 }).primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  challenge: varchar("challenge", { length: 400 }).notNull(),
  expiresAt: instant("expires_at").notNull(),
  createdAt: instant("created_at").notNull().defaultNow(),
});

/* ----------------------------------------------------------------- cursos */

/**
 * Un curso vendible. Va aparte de `services`: un servicio es una cita con
 * duración y horario, un curso es contenido con acceso. El precio y la
 * duración del acceso son ajustes de Naty desde el panel, no del código.
 */
export const courses = pgTable(
  "courses",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    title: varchar("title", { length: 140 }).notNull(),
    shortDescription: text("short_description").notNull().default(""),
    longDescription: text("long_description"),
    /** CLP entero. En 0 el curso no se puede comprar. */
    priceClp: integer("price_clp").notNull().default(0),
    /** Precio online fuera de Chile, en centavos de USD. En 0 no se vende en dólares. */
    priceUsdCents: integer("price_usd_cents").notNull().default(0),
    /** Meses de acceso desde la compra. Nulo = de por vida. */
    accessMonths: integer("access_months"),
    pathMode: coursePathModeEnum("path_mode").notNull().default("hybrid"),
    /** Id del video de bienvenida en Bunny Stream. */
    welcomeVideoId: varchar("welcome_video_id", { length: 64 }),
    imageUrl: varchar("image_url", { length: 500 }),
    /** Sólo se vende y se muestra publicado cuando Naty lo activa. */
    active: boolean("active").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [index("courses_active_sort_idx").on(table.active, table.sortOrder)]
);

export const courseModules = pgTable(
  "course_modules",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 140 }).notNull(),
    description: text("description").notNull().default(""),
    imageUrl: varchar("image_url", { length: 500 }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("course_modules_course_idx").on(table.courseId, table.sortOrder)]
);

export const courseLessons = pgTable(
  "course_lessons",
  {
    id: serial("id").primaryKey(),
    moduleId: integer("module_id")
      .notNull()
      .references(() => courseModules.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 140 }).notNull(),
    summary: text("summary").notNull().default(""),
    content: text("content").notNull().default(""),
    /** Id del video en Bunny Stream. Nulo = lección sólo de texto. */
    videoId: varchar("video_id", { length: 64 }),
    published: boolean("published").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [index("course_lessons_module_idx").on(table.moduleId, table.sortOrder)]
);

/**
 * Archivos descargables de una lección (PDF del kit clínico, hojas de práctica).
 * `path` es la ruta exacta dentro de Bunny Storage, tal como aparece allá.
 */
export const courseLessonFiles = pgTable(
  "course_lesson_files",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => courseLessons.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 140 }).notNull(),
    /** Cuándo usar este documento. */
    description: text("description").notNull().default(""),
    path: varchar("path", { length: 500 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("course_lesson_files_lesson_idx").on(table.lessonId, table.sortOrder)],
);

/**
 * El acceso de una alumna a un curso. La crea el pago aprobado (o Naty a mano
 * desde el panel). `expiresAt` nulo = acceso de por vida. El acceso se revoca
 * cambiando `status`, sin borrar la fila: queda el historial.
 */
export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    status: enrollmentStatusEnum("status").notNull().default("active"),
    startsAt: instant("starts_at").notNull().defaultNow(),
    expiresAt: instant("expires_at"),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [uniqueIndex("enrollments_course_customer_key").on(table.courseId, table.customerId)]
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: serial("id").primaryKey(),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => courseLessons.id, { onDelete: "cascade" }),
    completedAt: instant("completed_at"),
    /** Segundo donde quedó el video, para retomarlo. */
    positionSec: integer("position_sec").notNull().default(0),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [
    uniqueIndex("lesson_progress_enrollment_lesson_key").on(table.enrollmentId, table.lessonId),
  ]
);

/**
 * Pago de un curso. Va aparte de `payments` porque aquel cuelga de una cita
 * (`appointment_id` obligatorio) y un curso no tiene cita.
 */
export const coursePayments = pgTable(
  "course_payments",
  {
    id: serial("id").primaryKey(),
    /** Referencia pública que viaja a Mercado Pago como `external_reference`. */
    publicId: varchar("public_id", { length: 32 }).notNull().unique(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    /** Identificador del pago en Mercado Pago. Único: hace idempotente el webhook. */
    externalId: varchar("external_id", { length: 64 }).unique(),
    status: paymentStatusEnum("status").notNull().default("pending"),
    /** Lo cobrado a la alumna (precio + comisiones). En pagos en dólares queda en 0: ver `amountUsdCents`. */
    amountClp: integer("amount_clp").notNull(),
    feeClp: integer("fee_clp").notNull().default(0),
    /** Quién cobró: Mercado Pago (CLP, Chile) o PayPal (USD, resto del mundo). */
    provider: varchar("provider", { length: 20 }).notNull().default("mercadopago"),
    currency: varchar("currency", { length: 3 }).notNull().default("CLP"),
    /** Lo cobrado en centavos de dólar cuando `currency` es USD. */
    amountUsdCents: integer("amount_usd_cents").notNull().default(0),
    /** Profesión y licencia que declaró quien compra (el curso es sólo para profesionales de la salud). */
    buyerInfo: text("buyer_info"),
    rawPayload: text("raw_payload"),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  table => [index("course_payments_status_updated_idx").on(table.status, table.updatedAt)]
);

/** Enlaces mágicos de ingreso al aula. Se guarda sólo el hash del token. */
export const studentLoginLinks = pgTable(
  "student_login_links",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: instant("expires_at").notNull(),
    usedAt: instant("used_at"),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("student_login_links_customer_idx").on(table.customerId)]
);

/** Sesiones de alumnas, una por dispositivo (tope: MAX_STUDENT_DEVICES). */
export const studentSessions = pgTable(
  "student_sessions",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    userAgent: varchar("user_agent", { length: 300 }),
    expiresAt: instant("expires_at").notNull(),
    lastSeenAt: instant("last_seen_at").notNull().defaultNow(),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  table => [index("student_sessions_customer_idx").on(table.customerId)]
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type WebauthnCredential = typeof webauthnCredentials.$inferSelect;
export type Service = typeof services.$inferSelect;
export type InsertService = typeof services.$inferInsert;
export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = typeof appointments.$inferInsert;
export type AppointmentService = typeof appointmentServices.$inferSelect;
export type Location = typeof locations.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type BusinessHour = typeof businessHours.$inferSelect;
export type TimeOff = typeof timeOff.$inferSelect;
export type DateOverride = typeof dateOverrides.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type MercadoPagoConnection = typeof mercadoPagoConnection.$inferSelect;
export type SchedulingSettings = typeof schedulingSettings.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type EmailJob = typeof emailJobs.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type CourseModule = typeof courseModules.$inferSelect;
export type CourseLesson = typeof courseLessons.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type CoursePayment = typeof coursePayments.$inferSelect;
export type CourseLessonFile = typeof courseLessonFiles.$inferSelect;
