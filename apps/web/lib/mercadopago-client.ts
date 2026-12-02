import { initMercadoPago } from "@mercadopago/sdk-react";

/** El SDK toca `window` al inicializarse: una sola vez por sesión de página. */
let initialized = false;

export function ensureMercadoPago(publicKey: string): void {
  if (initialized) return;
  initMercadoPago(publicKey, { locale: "es-CL" });
  initialized = true;
}

/** Estilo del formulario de pago, el mismo de las reservas. Va fuera de los componentes para que el SDK reciba siempre el mismo objeto. */
export const BRICK_CUSTOMIZATION = {
  paymentMethods: {
    creditCard: "all",
    debitCard: "all",
    mercadoPago: "all",
    prepaidCard: "all",
    maxInstallments: 1,
  },
  visual: {
    style: {
      theme: "default",
      customVariables: {
        baseColor: "#ff5c89",
        baseColorFirstVariant: "#e8447a",
        textPrimaryColor: "#3b1626",
        textSecondaryColor: "#6b4456",
        inputBackgroundColor: "#ffffff",
        formBackgroundColor: "#fff6f8",
        borderRadiusMedium: "10px",
        errorColor: "#e11d48",
      },
    },
  },
} as const;
