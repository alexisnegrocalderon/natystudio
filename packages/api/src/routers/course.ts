import { TRPCError } from "@trpc/server";
import { coursePurchaseSchema, coursePurchaseStatusSchema } from "@naty/shared";
import { ENV } from "../env";
import { getCoursePurchaseStatus, purchaseCourse } from "../services/course-payments";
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

    const ip = ctx.req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocida";
    if (isRateLimited(`course-purchase:${ip}`, 12, 10 * 60_000)) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Demasiados intentos. Espera unos minutos.",
      });
    }

    return purchaseCourse(input);
  }),

  /** Sondeo mientras un pago queda "in_process": el webhook lo resuelve en paralelo. */
  purchaseStatus: publicProcedure.input(coursePurchaseStatusSchema).query(async ({ input }) => {
    return getCoursePurchaseStatus(input.publicId);
  }),
});
