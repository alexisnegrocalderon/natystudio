import { describe, expect, it } from "vitest";
import { formatUsd } from "./format";
import { pricingRegionFromCountry } from "./region";

describe("pricingRegionFromCountry", () => {
  it("Chile y país desconocido → cl", () => {
    expect(pricingRegionFromCountry("CL")).toBe("cl");
    expect(pricingRegionFromCountry("cl")).toBe("cl");
    expect(pricingRegionFromCountry(null)).toBe("cl");
    expect(pricingRegionFromCountry("")).toBe("cl");
  });
  it("EE.UU. → us; el resto → intl", () => {
    expect(pricingRegionFromCountry("US")).toBe("us");
    expect(pricingRegionFromCountry("MX")).toBe("intl");
    expect(pricingRegionFromCountry("ES")).toBe("intl");
  });
});

describe("formatUsd", () => {
  it("muestra dólares enteros sin decimales", () => {
    expect(formatUsd(39700)).toBe("US$397");
    expect(formatUsd(99900)).toBe("US$999");
    expect(formatUsd(49950)).toBe("US$499.50");
    expect(formatUsd(150000)).toBe("US$1,500");
  });
});
