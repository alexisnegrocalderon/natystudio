import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildEmbedUrl, buildStorageUrl } from "./bunny";

describe("buildEmbedUrl", () => {
  it("firma con SHA256 hex de clave + video + expira", () => {
    const url = new URL(
      buildEmbedUrl({ libraryId: "123", videoId: "abc-def", tokenKey: "k", expires: 1000 })
    );
    expect(url.origin + url.pathname).toBe("https://iframe.mediadelivery.net/embed/123/abc-def");
    expect(url.searchParams.get("expires")).toBe("1000");
    expect(url.searchParams.get("token")).toBe(
      createHash("sha256").update("kabc-def1000").digest("hex")
    );
  });
});

describe("buildStorageUrl", () => {
  const key = "secreto";

  it("firma la ruta sin codificar y la codifica en la URL", () => {
    const path = "MANUAL DEL CURSO/Manual · cutáneas.pdf";
    const url = new URL(
      buildStorageUrl({ host: "h.b-cdn.net", path, tokenKey: key, expires: 2000 })
    );

    expect(url.pathname).toBe("/MANUAL%20DEL%20CURSO/Manual%20%C2%B7%20cuta%CC%81neas.pdf");
    const expected = createHash("sha256")
      .update(`${key}/${path}2000`)
      .digest("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    expect(url.searchParams.get("token")).toBe(expected);
    expect(url.searchParams.get("expires")).toBe("2000");
  });

  it("no depende de que la ruta traiga barra inicial", () => {
    const a = buildStorageUrl({ host: "h", path: "a/b.pdf", tokenKey: key, expires: 1 });
    const b = buildStorageUrl({ host: "h", path: "/a/b.pdf", tokenKey: key, expires: 1 });
    expect(a).toBe(b);
  });

  it("el token no lleva caracteres que rompan una URL", () => {
    const url = new URL(buildStorageUrl({ host: "h", path: "x.pdf", tokenKey: key, expires: 3 }));
    expect(url.searchParams.get("token")).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
