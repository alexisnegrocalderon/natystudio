import { createHash } from "node:crypto";
import { and, asc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { MAX_STUDENT_DEVICES } from "@naty/shared";
import { generateToken } from "../auth/session";
import {
  db,
  customers,
  enrollments,
  studentLoginLinks,
  studentSessions,
  type Customer,
} from "../db";
import { ENV } from "../env";
import { hasActiveAccess } from "./course-access";
import { enqueueManualMessage, flushEmailsSoon } from "./email";

/** El enlace del correo sirve una vez y poco tiempo. */
export const LOGIN_LINK_TTL_MS = 20 * 60_000;
/** Cada dispositivo queda con sesión abierta este tiempo. */
export const STUDENT_SESSION_TTL_MS = 30 * 24 * 3_600_000;
/** Tope de enlaces pedidos por alumna en una ventana corta (evita usar el sitio para mandar correo en masa). */
const MAX_LINKS_PER_WINDOW = 3;
const LINK_WINDOW_MS = 10 * 60_000;

/** En la base sólo vive el hash: una copia de la base no sirve para entrar. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Manda el enlace de ingreso si el correo pertenece a una alumna con acceso vigente.
 * Responde igual exista o no: así nadie puede averiguar quién está inscrita.
 */
export async function requestStudentLogin(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || email.length > 320) return;

  const [customer] = await db.select().from(customers).where(eq(customers.email, email)).limit(1);
  if (!customer) return;

  const owned = await db.select().from(enrollments).where(eq(enrollments.customerId, customer.id));
  if (!owned.some(enrollment => hasActiveAccess(enrollment))) return;

  const [recent] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(studentLoginLinks)
    .where(
      and(
        eq(studentLoginLinks.customerId, customer.id),
        gt(studentLoginLinks.createdAt, new Date(Date.now() - LINK_WINDOW_MS))
      )
    );
  if ((recent?.total ?? 0) >= MAX_LINKS_PER_WINDOW) return;

  await sendStudentLoginLink(customer);
}

/**
 * Crea un enlace de ingreso de un solo uso y lo manda por correo. La compra lo usa para entregar
 * el acceso; el ingreso normal lo usa después de comprobar que la alumna tiene un curso vigente.
 */
export async function sendStudentLoginLink(
  customer: Pick<Customer, "id" | "email" | "name">,
  options: { subject?: string; intro?: string } = {}
): Promise<void> {
  const token = generateToken(32);
  await db.insert(studentLoginLinks).values({
    customerId: customer.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + LOGIN_LINK_TTL_MS),
  });

  const firstName = customer.name.split(" ")[0];
  await enqueueManualMessage(
    customer.email,
    options.subject ?? "Tu enlace para entrar al aula",
    `Hola ${firstName},\n\n${options.intro ?? "Usa este botón para entrar al aula."} El enlace sirve una sola vez y vence en 20 minutos; si caduca, pide otro en ${ENV.siteUrl}/aula con este mismo correo.\n\nSi no lo pediste tú, puedes ignorar este correo.`,
    { label: "Entrar al aula", url: `${ENV.siteUrl}/aula/entrar?token=${token}` }
  );
  await flushEmailsSoon();
}

/**
 * Canjea el enlace del correo por una sesión. La marca de "usado" y la lectura
 * ocurren en una sola sentencia: dos clics a la vez no pueden entrar los dos.
 */
export async function consumeLoginLink(
  token: string,
  userAgent: string | null
): Promise<{ sessionToken: string; expiresAt: Date } | null> {
  if (!token || token.length > 200) return null;

  const [link] = await db
    .update(studentLoginLinks)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(studentLoginLinks.tokenHash, hashToken(token)),
        isNull(studentLoginLinks.usedAt),
        gt(studentLoginLinks.expiresAt, new Date())
      )
    )
    .returning();
  if (!link) return null;

  const sessionToken = generateToken(32);
  const expiresAt = new Date(Date.now() + STUDENT_SESSION_TTL_MS);
  await db.insert(studentSessions).values({
    customerId: link.customerId,
    tokenHash: hashToken(sessionToken),
    userAgent: userAgent?.slice(0, 300) ?? null,
    expiresAt,
  });

  // Tope de dispositivos: al entrar en uno nuevo se cierra el que lleva más tiempo sin usarse.
  const sessions = await db
    .select({ id: studentSessions.id })
    .from(studentSessions)
    .where(eq(studentSessions.customerId, link.customerId))
    .orderBy(asc(studentSessions.lastSeenAt));
  const excess = sessions.length - MAX_STUDENT_DEVICES;
  if (excess > 0) {
    await db.delete(studentSessions).where(
      inArray(
        studentSessions.id,
        sessions.slice(0, excess).map(session => session.id)
      )
    );
  }

  return { sessionToken, expiresAt };
}

/** La alumna dueña de una cookie de sesión, o nulo si no existe o venció. */
export async function studentFromSessionToken(token: string | undefined): Promise<Customer | null> {
  if (!token || token.length > 200) return null;

  const rows = await db
    .select({ session: studentSessions, customer: customers })
    .from(studentSessions)
    .innerJoin(customers, eq(studentSessions.customerId, customers.id))
    .where(
      and(
        eq(studentSessions.tokenHash, hashToken(token)),
        gt(studentSessions.expiresAt, new Date())
      )
    )
    .limit(1);
  const found = rows[0];
  if (!found) return null;

  // Sólo se actualiza "visto por última vez" si pasó más de una hora: no hay escritura en cada página.
  if (Date.now() - found.session.lastSeenAt.getTime() > 3_600_000) {
    await db
      .update(studentSessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(studentSessions.id, found.session.id));
  }
  return found.customer;
}

export async function endStudentSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await db.delete(studentSessions).where(eq(studentSessions.tokenHash, hashToken(token)));
}
