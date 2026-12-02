import { TRPCError } from "@trpc/server";
import { and, count, eq } from "drizzle-orm";
import type { CoursePurchaseInput, PaymentStatus } from "@naty/shared";
import { generateToken } from "../auth/session";
import { db, courses, coursePayments, customers, enrollments } from "../db";
import { findOrCreateCustomer, grantEnrollment, revokeEnrollment } from "./aula";
import { hasActiveAccess } from "./course-access";
import {
  calculateServiceCharge,
  createMpPayment,
  mapMpStatus,
  rejectionMessage,
  type MpPayment,
} from "./mercadopago";
import { getSellerAccessToken } from "./mercadopago-connection";
import { reportCourseSale } from "./sales-sync";
import { sendStudentLoginLink } from "./student-auth";

/** Intentos de pago de un mismo curso por una misma persona antes de pedirle que escriba. */
export const MAX_COURSE_PAYMENT_ATTEMPTS = 5;

/* ------------------------------------------------------------ puras --- */

/**
 * Qué cambios de estado se aceptan. Un pago aprobado sólo puede pasar a devuelto: un aviso atrasado o
 * un estado que no reconocemos (que `mapMpStatus` trata como pendiente) nunca le quita el acceso a quien ya pagó.
 */
export function canTransitionCoursePayment(current: PaymentStatus, next: PaymentStatus): boolean {
  if (current === next) return false;
  if (current === "approved") return next === "refunded";
  if (current === "refunded") return false;
  return true;
}

/** El identificador que viaja a Mercado Pago, para reconocer este pago como de un curso. */
export const courseExternalReference = (publicId: string) => `curso-${publicId}`;

/* ----------------------------------------------------------- resultado --- */

/**
 * Único punto donde un resultado de Mercado Pago cambia un pago de curso. Lo usan la respuesta en línea,
 * el webhook y el reconciliador del cron, así que es seguro repetirla: si el estado ya era ése, no hace nada.
 * El acceso al curso se da (o se quita) en la misma transacción que el estado del pago: nunca queda una
 * alumna que pagó sin acceso, ni un acceso sin pago.
 */
export async function applyCoursePaymentResult(args: {
  paymentRowId: number;
  mp: MpPayment;
}): Promise<{ paymentStatus: PaymentStatus; changed: boolean }> {
  const next = mapMpStatus(args.mp.status);
  const rawPayload = JSON.stringify(args.mp).slice(0, 8000);

  const result = await db.transaction(async tx => {
    const [row] = await tx
      .select()
      .from(coursePayments)
      .where(eq(coursePayments.id, args.paymentRowId))
      .limit(1);
    if (!row) return { changed: false, paymentStatus: next, grantedTo: null as number | null };
    if (!canTransitionCoursePayment(row.status, next)) {
      return { changed: false, paymentStatus: row.status, grantedTo: null };
    }

    // `status = current` en el UPDATE: si otro proceso lo cambió entre la lectura y ahora, éste no pisa nada.
    const [updated] = await tx
      .update(coursePayments)
      .set({ status: next, externalId: String(args.mp.id), rawPayload, updatedAt: new Date() })
      .where(and(eq(coursePayments.id, row.id), eq(coursePayments.status, row.status)))
      .returning();
    if (!updated) return { changed: false, paymentStatus: row.status, grantedTo: null };

    if (next === "approved") {
      const [course] = await tx
        .select()
        .from(courses)
        .where(eq(courses.id, updated.courseId))
        .limit(1);
      if (!course)
        throw new Error(`El curso ${updated.courseId} del pago ${updated.id} ya no existe.`);
      await grantEnrollment(tx, course, updated.customerId);
      return { changed: true, paymentStatus: next, grantedTo: updated.customerId };
    }

    if (next === "refunded") {
      const [enrollment] = await tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.courseId, updated.courseId),
            eq(enrollments.customerId, updated.customerId)
          )
        )
        .limit(1);
      if (enrollment) await revokeEnrollment(enrollment.id, tx);
    }
    return { changed: true, paymentStatus: next, grantedTo: null };
  });

  // El correo con el enlace de ingreso sale después de confirmar la transacción: si falla, el pago y el acceso
  // ya están y la alumna puede pedir otro enlace en /aula.
  if (result.grantedTo !== null) {
    try {
      const [customer] = await db
        .select()
        .from(customers)
        .where(eq(customers.id, result.grantedTo))
        .limit(1);
      const [row] = await db
        .select({ title: courses.title })
        .from(coursePayments)
        .innerJoin(courses, eq(coursePayments.courseId, courses.id))
        .where(eq(coursePayments.id, args.paymentRowId))
        .limit(1);
      if (customer) {
        await sendStudentLoginLink(customer, {
          subject: "Tu acceso al curso ya está listo",
          intro: `Gracias por tu compra. Ya tienes acceso a «${row?.title ?? "tu curso"}»: usa este botón para entrar al aula.`,
        });
      }
    } catch (error) {
      console.error(
        "[curso] el pago quedó aprobado pero no se pudo enviar el correo de acceso:",
        error
      );
    }
  }

  // Se informa al panel sólo cuando el estado realmente cambió: el webhook y la respuesta en línea suelen llegar
  // a la vez y la segunda no debe duplicar nada (la cola además es única por pago y tipo).
  if (result.changed && (result.paymentStatus === "approved" || result.paymentStatus === "refunded")) {
    await reportCourseSale(args.paymentRowId, result.paymentStatus === "approved" ? "paid" : "refunded");
  }

  return { paymentStatus: result.paymentStatus, changed: result.changed };
}

/* -------------------------------------------------------------- compra --- */

export type CoursePurchaseResult = {
  outcome: "approved" | "in_process" | "rejected";
  message: string;
  /** Con esto el navegador consulta el estado mientras el pago se valida. */
  publicId: string;
};

/**
 * Cobra un curso. El monto sale siempre del precio vigente del curso en la base, nunca del navegador;
 * a ese precio se le suman las mismas comisiones que ya se muestran en las reservas.
 */
export async function purchaseCourse(input: CoursePurchaseInput): Promise<CoursePurchaseResult> {
  const [course] = await db.select().from(courses).where(eq(courses.id, input.courseId)).limit(1);
  if (!course || !course.active) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Este curso no está disponible." });
  }
  if (course.priceClp <= 0) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Este curso todavía no tiene un valor para comprarlo en línea.",
    });
  }

  const customer = await findOrCreateCustomer(db, input.customer);

  const [owned] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.courseId, course.id), eq(enrollments.customerId, customer.id)))
    .limit(1);
  if (owned && hasActiveAccess(owned)) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Ya tienes este curso activo. Entra desde tu aula con este mismo correo.",
    });
  }

  const [attempts] = await db
    .select({ total: count() })
    .from(coursePayments)
    .where(and(eq(coursePayments.courseId, course.id), eq(coursePayments.customerId, customer.id)));
  if ((attempts?.total ?? 0) >= MAX_COURSE_PAYMENT_ATTEMPTS) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message:
        "Ya intentaste pagar varias veces este curso. Escríbenos por WhatsApp para ayudarte.",
    });
  }

  const charge = calculateServiceCharge(course.priceClp);
  const publicId = generateToken(16);
  const [row] = await db
    .insert(coursePayments)
    .values({
      publicId,
      courseId: course.id,
      customerId: customer.id,
      status: "pending",
      amountClp: charge.chargeClp,
      feeClp: charge.feeClp,
    })
    .returning();

  const sellerAccessToken = await getSellerAccessToken();

  let mp: MpPayment;
  try {
    mp = await createMpPayment({
      amountClp: charge.chargeClp,
      token: input.formData.token,
      paymentMethodId: input.formData.payment_method_id,
      issuerId: input.formData.issuer_id,
      installments: input.formData.installments,
      payerEmail: input.formData.payer.email,
      payerIdentification: input.formData.payer.identification,
      description: `${course.title} · naty.studio`,
      externalReference: courseExternalReference(publicId),
      metadata: { kind: "course", course_payment_id: row.id, course_id: course.id },
      idempotencyKey: `course:${publicId}`,
      sellerAccessToken,
      applicationFeeClp: sellerAccessToken ? charge.platformFeeClp : undefined,
    });
  } catch (error) {
    // El cobro no llegó a Mercado Pago: no se gasta uno de los intentos de la persona.
    await db.delete(coursePayments).where(eq(coursePayments.id, row.id));
    throw error;
  }

  const applied = await applyCoursePaymentResult({ paymentRowId: row.id, mp });

  if (applied.paymentStatus === "approved") {
    return {
      outcome: "approved",
      publicId,
      message: "¡Pago aprobado! Te enviamos el enlace de ingreso a tu correo.",
    };
  }
  if (applied.paymentStatus === "rejected") {
    return { outcome: "rejected", publicId, message: rejectionMessage(mp.status_detail) };
  }
  return {
    outcome: "in_process",
    publicId,
    message: "Estamos validando tu pago. Te avisaremos apenas se confirme.",
  };
}

/** Estado de una compra, para el sondeo mientras el pago se valida. La referencia pública no se adivina. */
export async function getCoursePurchaseStatus(
  publicId: string
): Promise<{ status: PaymentStatus } | null> {
  const [row] = await db
    .select({ status: coursePayments.status })
    .from(coursePayments)
    .where(eq(coursePayments.publicId, publicId))
    .limit(1);
  return row ?? null;
}

/**
 * A qué fila de `course_payments` corresponde un pago que llegó por webhook. Primero por `external_id`;
 * si el aviso le ganó a nuestra propia respuesta, por el id que viaja en los metadatos, validando que la
 * referencia y el monto coincidan antes de confiar en él.
 */
export async function findCoursePaymentRowForMpPayment(mp: MpPayment): Promise<number | null> {
  const [byExternalId] = await db
    .select({ id: coursePayments.id })
    .from(coursePayments)
    .where(eq(coursePayments.externalId, String(mp.id)))
    .limit(1);
  if (byExternalId) return byExternalId.id;

  if (mp.metadata?.kind !== "course") return null;
  const rowId = mp.metadata.course_payment_id;
  if (typeof rowId !== "number") return null;

  const [row] = await db.select().from(coursePayments).where(eq(coursePayments.id, rowId)).limit(1);
  if (!row) return null;

  const matches =
    mp.external_reference === courseExternalReference(row.publicId) &&
    row.amountClp === Math.round(mp.transaction_amount);
  return matches ? row.id : null;
}
