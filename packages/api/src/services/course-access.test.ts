import { describe, expect, it } from "vitest";
import { computeAccessExpiry, hasActiveAccess } from "./course-access";

const d = (iso: string) => new Date(iso);

describe("computeAccessExpiry", () => {
  it("devuelve null para acceso de por vida", () => {
    expect(computeAccessExpiry(d("2026-12-01T12:00:00Z"), null)).toBeNull();
  });

  it("suma meses de calendario", () => {
    expect(computeAccessExpiry(d("2026-12-01T12:00:00Z"), 12)?.toISOString()).toBe(
      "2027-12-01T12:00:00.000Z"
    );
    expect(computeAccessExpiry(d("2026-11-15T09:30:00Z"), 3)?.toISOString()).toBe(
      "2027-02-15T09:30:00.000Z"
    );
  });

  it("respeta el fin de mes", () => {
    expect(computeAccessExpiry(d("2027-01-31T10:00:00Z"), 1)?.toISOString()).toBe(
      "2027-02-28T10:00:00.000Z"
    );
    expect(computeAccessExpiry(d("2028-01-31T10:00:00Z"), 1)?.toISOString()).toBe(
      "2028-02-29T10:00:00.000Z"
    );
    expect(computeAccessExpiry(d("2026-08-31T10:00:00Z"), 1)?.toISOString()).toBe(
      "2026-09-30T10:00:00.000Z"
    );
  });

  it("no modifica la fecha original", () => {
    const start = d("2026-12-01T12:00:00Z");
    computeAccessExpiry(start, 6);
    expect(start.toISOString()).toBe("2026-12-01T12:00:00.000Z");
  });
});

describe("hasActiveAccess", () => {
  const now = d("2026-12-01T12:00:00Z");

  it("da acceso de por vida mientras esté activa", () => {
    expect(
      hasActiveAccess(
        { status: "active", startsAt: d("2026-01-01T00:00:00Z"), expiresAt: null },
        now
      )
    ).toBe(true);
  });

  it("lo quita al revocar", () => {
    expect(
      hasActiveAccess(
        { status: "revoked", startsAt: d("2026-01-01T00:00:00Z"), expiresAt: null },
        now
      )
    ).toBe(false);
  });

  it("lo quita al vencer", () => {
    expect(
      hasActiveAccess(
        {
          status: "active",
          startsAt: d("2026-01-01T00:00:00Z"),
          expiresAt: d("2026-12-01T12:00:00Z"),
        },
        now
      )
    ).toBe(false);
    expect(
      hasActiveAccess(
        {
          status: "active",
          startsAt: d("2026-01-01T00:00:00Z"),
          expiresAt: d("2026-12-01T12:00:01Z"),
        },
        now
      )
    ).toBe(true);
  });

  it("no da acceso antes de la fecha de inicio", () => {
    expect(
      hasActiveAccess(
        { status: "active", startsAt: d("2027-01-01T00:00:00Z"), expiresAt: null },
        now
      )
    ).toBe(false);
  });
});
