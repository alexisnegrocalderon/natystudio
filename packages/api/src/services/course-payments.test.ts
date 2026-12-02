import { describe, expect, it } from "vitest";
import { calculateServiceCharge } from "./mercadopago";
import { canTransitionCoursePayment, courseExternalReference } from "./course-payments";

describe("canTransitionCoursePayment", () => {
  it("acepta el camino normal: pendiente → aprobado o rechazado", () => {
    expect(canTransitionCoursePayment("pending", "approved")).toBe(true);
    expect(canTransitionCoursePayment("pending", "rejected")).toBe(true);
    expect(canTransitionCoursePayment("pending", "cancelled")).toBe(true);
  });

  it("no repite un estado (un aviso duplicado no hace nada)", () => {
    expect(canTransitionCoursePayment("approved", "approved")).toBe(false);
    expect(canTransitionCoursePayment("pending", "pending")).toBe(false);
  });

  it("un pago aprobado sólo puede pasar a devuelto: un aviso atrasado no quita el acceso", () => {
    expect(canTransitionCoursePayment("approved", "pending")).toBe(false);
    expect(canTransitionCoursePayment("approved", "rejected")).toBe(false);
    expect(canTransitionCoursePayment("approved", "cancelled")).toBe(false);
    expect(canTransitionCoursePayment("approved", "refunded")).toBe(true);
  });

  it("un pago devuelto no vuelve a ningún estado", () => {
    expect(canTransitionCoursePayment("refunded", "approved")).toBe(false);
    expect(canTransitionCoursePayment("refunded", "pending")).toBe(false);
  });

  it("un pago rechazado puede aprobarse después (otro intento resuelto tarde)", () => {
    expect(canTransitionCoursePayment("rejected", "approved")).toBe(true);
  });
});

describe("compra de un curso", () => {
  it("la referencia que viaja a Mercado Pago distingue los cursos de las reservas", () => {
    expect(courseExternalReference("AbC123")).toBe("curso-AbC123");
  });

  it("a un curso se le suman las mismas comisiones que a una reserva, y Naty recibe el precio completo", () => {
    const charge = calculateServiceCharge(200_000);
    expect(charge.chargeClp).toBe(200_000 + 3_000 + 5_600);
    expect(charge.chargeClp - charge.feeClp).toBe(200_000);
    expect(charge.platformFeeClp).toBe(3_000);
  });
});
