import { TRPCError } from "@trpc/server";
import {
  coursePurchaseSchema,
  coursePurchaseStatusSchema,
  paypalPurchaseSchema,
} from "@naty/shared";
import { ENV, paypalEnabled } from "../env";
import {
  getCoursePurchaseStatus,
  purchaseCourse,
  startPayPalPurchase,
} from "../services/course-payments";
import { isRateLimited } from "../services/rateLimit";
import { publicProcedure, router } from "../trpc";

export const courseRouter = router({
  /** Cobra un curso con el Payment Brick. Mismas reglas que las reservas: sólo con los pagos activados. */
  purchase: publicProcedure.input(coursePurchaseSchema).mutation(async ({ input, ctx }) => {
    if (!ENV.paymentsEnabled) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Los pagos en línea no están disponibles.",
      });
    }

    // El precio en pesos es sólo para Chile: quien navega desde otro país (aunque elija "Chile" a mano)
    // paga en dólares. Sin la cabecera (desarrollo local) no se bloquea.
    const country = ctx.req.headers.get("x-vercel-ip-country")?.toUpperCase();
    if (country && country !== "CL") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message:
          "El pago en pesos chilenos es sólo desde Chile. Desde tu país el curso se paga en dólares.",
      });
    }

    const ip = ctx.req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocida";
    if (isRateLimited(`course-purchase:${ip}`, 12, 10 * 60_000)) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Demasiados intentos. Espera unos minutos.",
      });
    }

    return purchaseCourse(input);
  }),

  /**
   * Empieza la compra en dólares con PayPal y devuelve el enlace al que mandar a la persona. El precio en dólares es
   * sólo para quien navega fuera de Chile: desde Chile se paga en pesos (Mercado Pago), así nadie elige la moneda.
   */
  startPaypal: publicProcedure.input(paypalPurchaseSchema).mutation(async ({ input, ctx }) => {
    if (!paypalEnabled) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "El pago con PayPal no está disponible todavía.",
      });
    }

    const country = ctx.req.headers.get("x-vercel-ip-country")?.toUpperCase();
    if (country === "CL") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Desde Chile el curso se paga en pesos chilenos.",
      });
    }

    const ip = ctx.req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocida";
    if (isRateLimited(`course-paypal:${ip}`, 12, 10 * 60_000)) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Demasiados intentos. Espera unos minutos.",
      });
    }

    return startPayPalPurchase(input);
  }),

  /** Sondeo mientras un pago queda "in_process": el webhook lo resuelve en paralelo. */
  purchaseStatus: publicProcedure.input(coursePurchaseStatusSchema).query(async ({ input }) => {
    return getCoursePurchaseStatus(input.publicId);
  }),
});
