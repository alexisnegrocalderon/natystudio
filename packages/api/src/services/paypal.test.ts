import { describe, expect, it } from "vitest";
import {
  approvalUrl,
  buildOrderBody,
  captureMatches,
  firstCapture,
  mapPayPalCaptureStatus,
  usdCentsFromValue,
  usdValue,
} from "./paypal";

describe("montos en dólares", () => {
  it("convierte centavos al formato de PayPal", () => {
    expect(usdValue(39700)).toBe("397.00");
    expect(usdValue(99900)).toBe("999.00");
    expect(usdValue(4995)).toBe("49.95");
    expect(usdValue(5)).toBe("0.05");
  });

  it("lee de vuelta lo que PayPal informa", () => {
    expect(usdCentsFromValue("397.00")).toBe(39700);
    expect(usdCentsFromValue("49.9")).toBe(4990);
    expect(usdCentsFromValue("397")).toBe(39700);
    expect(usdCentsFromValue("abc")).toBeNull();
    expect(usdCentsFromValue("-5.00")).toBeNull();
    expect(usdCentsFromValue(397)).toBeNull();
  });
});

describe("estado de la captura", () => {
  it("sólo COMPLETED da acceso", () => {
    expect(mapPayPalCaptureStatus("COMPLETED")).toBe("approved");
    expect(mapPayPalCaptureStatus("PENDING")).toBe("pending");
    expect(mapPayPalCaptureStatus("DECLINED")).toBe("rejected");
    expect(mapPayPalCaptureStatus("REFUNDED")).toBe("refunded");
  });

  it("un devuelto parcial o un estado desconocido no cambia el acceso", () => {
    expect(mapPayPalCaptureStatus("PARTIALLY_REFUNDED")).toBe("pending");
    expect(mapPayPalCaptureStatus(undefined)).toBe("pending");
    expect(mapPayPalCaptureStatus("ALGO_NUEVO")).toBe("pending");
  });
});

describe("captureMatches", () => {
  const capture = (value: string, currency = "USD") => ({
    id: "C1",
    status: "COMPLETED",
    amount: { currency_code: currency, value },
  });

  it("acepta el monto y la moneda exactos", () => {
    expect(captureMatches(capture("397.00"), 39700)).toBe(true);
  });

  it("rechaza un monto distinto, otra moneda o ninguna captura", () => {
    expect(captureMatches(capture("39.70"), 39700)).toBe(false);
    expect(captureMatches(capture("397.00", "CLP"), 39700)).toBe(false);
    expect(captureMatches(null, 39700)).toBe(false);
  });
});

describe("orden", () => {
  it("la orden lleva el precio, la referencia y vuelve al sitio", () => {
    const body = buildOrderBody({
      amountUsdCents: 39700,
      publicId: "abc123",
      description: "Curso",
      returnUrl: "https://x.cl/ok",
      cancelUrl: "https://x.cl/no",
    });
    expect(body.purchase_units[0].amount).toEqual({ currency_code: "USD", value: "397.00" });
    expect(body.purchase_units[0].custom_id).toBe("abc123");
    expect(body.payment_source.paypal.experience_context.return_url).toBe("https://x.cl/ok");
  });

  it("encuentra el enlace de pago y la captura", () => {
    expect(
      approvalUrl({
        id: "O",
        status: "PAYER_ACTION_REQUIRED",
        links: [
          { rel: "self", href: "a" },
          { rel: "payer-action", href: "b" },
        ],
      })
    ).toBe("b");
    expect(
      approvalUrl({ id: "O", status: "CREATED", links: [{ rel: "approve", href: "c" }] })
    ).toBe("c");
    expect(approvalUrl({ id: "O", status: "CREATED" })).toBeNull();
    expect(firstCapture({ id: "O", status: "COMPLETED" })).toBeNull();
    expect(
      firstCapture({
        id: "O",
        status: "COMPLETED",
        purchase_units: [{ payments: { captures: [{ id: "C", status: "COMPLETED" }] } }],
      })?.id
    ).toBe("C");
  });
});
