import type { EnrollmentStatus } from "@naty/shared";

/**
 * Cuándo vence el acceso a un curso comprado. `months` nulo = de por vida.
 * Suma meses de calendario respetando el fin de mes: comprar el 31 de enero
 * con 1 mes de acceso vence el 28 (o 29) de febrero, no el 3 de marzo.
 */
export function computeAccessExpiry(startsAt: Date, months: number | null): Date | null {
  if (months === null) return null;

  const result = new Date(startsAt);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/** Una inscripción da acceso sólo si está activa, ya empezó y no venció. */
export function hasActiveAccess(
  enrollment: { status: EnrollmentStatus; startsAt: Date; expiresAt: Date | null },
  now: Date = new Date()
): boolean {
  if (enrollment.status !== "active") return false;
  if (enrollment.startsAt.getTime() > now.getTime()) return false;
  return enrollment.expiresAt === null || enrollment.expiresAt.getTime() > now.getTime();
}
