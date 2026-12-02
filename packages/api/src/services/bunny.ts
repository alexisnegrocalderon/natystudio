import { createHash } from "node:crypto";
import { ENV } from "../env";

/**
 * Enlaces firmados de Bunny. Sin la clave de firma NO se genera ningún enlace:
 * es preferible que falte el video a servirlo sin protección.
 */

const sha256 = (value: string) => createHash("sha256").update(value);

/**
 * Reproductor de Bunny Stream con "Embed view token authentication":
 * token = SHA256_HEX(clave + videoId + expira).
 */
export function buildEmbedUrl(args: {
  libraryId: string;
  videoId: string;
  tokenKey: string;
  expires: number;
}): string {
  const token = sha256(args.tokenKey + args.videoId + args.expires).digest("hex");
  const params = new URLSearchParams({
    token,
    expires: String(args.expires),
    autoplay: "false",
    preload: "true",
    responsive: "true",
  });
  return `https://iframe.mediadelivery.net/embed/${encodeURIComponent(args.libraryId)}/${encodeURIComponent(args.videoId)}?${params}`;
}

/**
 * Archivo de Bunny Storage detrás de una Pull Zone con "Token authentication":
 * token = Base64URL(SHA256(clave + ruta + expira)), con la ruta SIN codificar
 * (tal como se ve en Storage) y firmada con barra inicial.
 */
export function buildStorageUrl(args: {
  host: string;
  path: string;
  tokenKey: string;
  expires: number;
}): string {
  const signedPath = `/${args.path.replace(/^\/+/, "")}`;
  const token = sha256(args.tokenKey + signedPath + args.expires)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const encodedPath = signedPath.split("/").map(encodeURIComponent).join("/");
  return `https://${args.host}${encodedPath}?token=${token}&expires=${args.expires}`;
}

const nowSec = () => Math.floor(Date.now() / 1000);

/** Nulo si Bunny Stream no está configurado. Vigencia: 6 horas (cubre una sesión de estudio). */
export function signedVideoUrl(videoId: string, ttlSec = 6 * 3600): string | null {
  const { streamLibraryId, streamTokenKey } = ENV.bunny;
  if (!streamLibraryId || !streamTokenKey) return null;
  return buildEmbedUrl({
    libraryId: streamLibraryId,
    videoId,
    tokenKey: streamTokenKey,
    expires: nowSec() + ttlSec,
  });
}

/** Nulo si Storage no está configurado. Vigencia corta: se genera al hacer clic. */
export function signedFileUrl(path: string, ttlSec = 300): string | null {
  const { storageHost, storageTokenKey } = ENV.bunny;
  if (!storageHost || !storageTokenKey) return null;
  return buildStorageUrl({
    host: storageHost,
    path,
    tokenKey: storageTokenKey,
    expires: nowSec() + ttlSec,
  });
}

export type BunnyVideo = { id: string; title: string; status: string; lengthSec: number };

/** Estados de Bunny Stream: 0 en cola, 1 subiendo, 2 procesando, 3 codificando, 4 listo, 5 error, 6 falló la subida. */
const VIDEO_STATUS: Record<number, string> = {
  0: "En cola",
  1: "Subiendo",
  2: "Procesando",
  3: "Codificando",
  4: "Listo",
  5: "Con error",
  6: "Falló la subida",
};

/** Videos de la biblioteca, para que Naty elija el de cada lección sin copiar IDs. */
export async function listLibraryVideos(): Promise<BunnyVideo[]> {
  const { streamLibraryId, streamApiKey } = ENV.bunny;
  if (!streamLibraryId || !streamApiKey) return [];

  const response = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(streamLibraryId)}/videos?page=1&itemsPerPage=100&orderBy=title`,
    { headers: { AccessKey: streamApiKey, accept: "application/json" }, cache: "no-store" }
  );
  if (!response.ok) throw new Error(`Bunny respondió ${response.status}`);

  const body = (await response.json()) as {
    items?: { guid: string; title: string; status: number; length: number }[];
  };
  return (body.items ?? []).map(item => ({
    id: item.guid,
    title: item.title,
    status: VIDEO_STATUS[item.status] ?? "Desconocido",
    lengthSec: Math.round(item.length ?? 0),
  }));
}
