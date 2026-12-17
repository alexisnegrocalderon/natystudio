import "dotenv/config";

const isProduction = process.env.NODE_ENV === "production";

function required(name: string, fallback?: string): string {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (fallback !== undefined && !isProduction) return fallback;
  throw new Error(
    `Falta la variable de entorno ${name}. Revisa apps/api/.env.example para saber qué valor espera.`,
  );
}

function optional(name: string, fallback = ""): string {
  return process.env[name]?.trim() || fallback;
}

function boolean(name: string, fallback: boolean): boolean {
  const value = process.env[name]?.trim().toLowerCase();
  if (!value) return fallback;
  return value === "true" || value === "1" || value === "yes";
}

export const ENV = {
  isProduction,
  databaseUrl: required("DATABASE_URL"),
  /** URL pública del sitio, usada para armar enlaces dentro de los correos. */
  siteUrl: optional("SITE_URL", "http://localhost:3000").replace(/\/$/, ""),

  /** Firma las cookies de sesión del panel. En producción es obligatoria. */
  adminSessionSecret: required("ADMIN_SESSION_SECRET", "desarrollo-inseguro-cambiar"),

  resendApiKey: optional("RESEND_API_KEY"),
  mailFrom: optional("MAIL_FROM", "naty.studio <onboarding@resend.dev>"),
  /**
   * Dónde llegan las respuestas de las clientas. El remitente (`MAIL_FROM`) puede ser una dirección del
   * dominio que no tiene casilla real; las respuestas se desvían a esta, p. ej. el Gmail personal de Naty.
   */
  mailReplyTo: optional("MAIL_REPLY_TO"),
  /** Casilla donde Naty recibe el aviso de cada reserva nueva. */
  adminNotifyEmail: optional("ADMIN_NOTIFY_EMAIL"),

  /** Secreto compartido con Next.js para revalidar páginas estáticas al editar contenido. */
  revalidateSecret: optional("REVALIDATE_SECRET"),

  /**
   * Protege /api/cron: sin este valor coincidiendo, cualquiera podría forzar
   * el reenvío de recordatorios repetidamente. Obligatorio en producción.
   */
  cronSecret: required("CRON_SECRET", "desarrollo-inseguro-cambiar"),

  /** Los pagos siguen apagados hasta que existan credenciales de Mercado Pago. */
  paymentsEnabled: boolean("PAYMENTS_ENABLED", false),
  mercadoPago: {
    accessToken: optional("MP_ACCESS_TOKEN"),
    publicKey: optional("MP_PUBLIC_KEY"),
    webhookSecret: optional("MP_WEBHOOK_SECRET"),
    /** Aplicación de Mercado Pago (marketplace) para conectar la cuenta de Naty vía OAuth. */
    clientId: optional("MP_CLIENT_ID"),
    clientSecret: optional("MP_CLIENT_SECRET"),
  },

  /**
   * Conexión de ventas con el panel de ANC. Las tres juntas activan el envío;
   * sin ellas las ventas se guardan en cola y salen apenas se configuren.
   */
  ancSales: {
    url: optional("ANC_SALES_URL"),
    sourceKey: optional("ANC_SALES_SOURCE_KEY"),
    secret: optional("ANC_SALES_SECRET"),
  },

  /**
   * PayPal: cobra el curso en dólares fuera de Chile. Sin Client ID y Secret el pago en USD queda apagado
   * y la página ofrece inscribirse por WhatsApp. `PAYPAL_ENV` es "sandbox" (pruebas) o "live" (real).
   */
  paypal: {
    clientId: optional("PAYPAL_CLIENT_ID"),
    clientSecret: optional("PAYPAL_CLIENT_SECRET"),
    env: optional("PAYPAL_ENV", "sandbox") === "live" ? ("live" as const) : ("sandbox" as const),
    /** Id del webhook registrado en PayPal; sin él no se aceptan avisos (no se puede validar su firma). */
    webhookId: optional("PAYPAL_WEBHOOK_ID"),
  },

  /** Redacción con IA (mailing y descripciones de servicios). Vacío = los botones de IA quedan apagados. */
  geminiApiKey: optional("GEMINI_API_KEY"),
  geminiModel: optional("GEMINI_MODEL", "gemini-3.6-flash"),

  /**
   * Bunny: video (Stream) y PDFs (Storage + Pull Zone con Token Authentication).
   * Sin estas claves el aula funciona pero no muestra videos ni descargas.
   */
  bunny: {
    streamLibraryId: optional("BUNNY_STREAM_LIBRARY_ID"),
    streamApiKey: optional("BUNNY_STREAM_API_KEY"),
    streamTokenKey: optional("BUNNY_STREAM_TOKEN_KEY"),
    storageHost: optional("BUNNY_STORAGE_HOST", "Retirolunares.b-cdn.net"),
    storageTokenKey: optional("BUNNY_STORAGE_TOKEN_KEY"),
  },

  /** Subida de fotos de servicios. Vacío = el form no ofrece cargar imagen. */
  blobReadWriteToken: optional("BLOB_READ_WRITE_TOKEN"),
} as const;

export const paypalEnabled = Boolean(ENV.paypal.clientId && ENV.paypal.clientSecret);

// Con la cuenta de Naty conectada por OAuth se cobra con su propio token, así
// que MP_ACCESS_TOKEN ya no es obligatorio: basta con las credenciales de la
// Aplicación (MP_CLIENT_ID / MP_CLIENT_SECRET) para poder conectar la cuenta.
if (
  ENV.paymentsEnabled &&
  !ENV.mercadoPago.accessToken &&
  !(ENV.mercadoPago.clientId && ENV.mercadoPago.clientSecret)
) {
  throw new Error(
    "PAYMENTS_ENABLED está en true pero faltan MP_CLIENT_ID y MP_CLIENT_SECRET. Deja los pagos apagados hasta tener las credenciales.",
  );
}

if (ENV.paymentsEnabled && !ENV.mercadoPago.webhookSecret) {
  // No es un error duro: los pagos igual funcionan por la respuesta en línea
  // de payment.process. Pero sin el secreto el webhook no puede validar su
  // firma y queda inerte, así que un pago que sólo se resuelve por webhook
  // (in_process → approved más tarde) se perdería hasta que corra el cron.
  console.warn(
    "[env] PAYMENTS_ENABLED está en true sin MP_WEBHOOK_SECRET: el webhook de Mercado Pago no podrá validar su firma.",
  );
}

if (ENV.isProduction && ENV.adminSessionSecret === "desarrollo-inseguro-cambiar") {
  throw new Error("ADMIN_SESSION_SECRET no puede quedarse con el valor de desarrollo en producción.");
}

if (ENV.isProduction && new URL(ENV.siteUrl).hostname === "localhost") {
  // Sin esto, un SITE_URL sin configurar cae en silencio a localhost — y recién
  // se nota semanas después, cuando algo que depende del dominio real (los
  // enlaces de los correos, o el RP ID de las passkeys de Face ID) falla en
  // producción sin ningún aviso en el momento del deploy.
  throw new Error("SITE_URL sigue apuntando a localhost en producción — configúrala en Vercel con el dominio real.");
}
