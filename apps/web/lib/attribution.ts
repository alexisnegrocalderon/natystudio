import type { Attribution } from "@naty/shared";

const KEY = "naty_attr";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

type Stored = { at: number; data: Attribution };

function clean(value: string | null | undefined, max: number): string | undefined {
  const text = value?.trim();
  return text ? text.slice(0, max) : undefined;
}

/**
 * Guarda de dónde llegó la visita (UTM de los anuncios, clic de Meta/Google o el sitio de origen).
 * Si la URL trae datos de campaña, reemplazan a lo guardado; si no, sólo se guarda algo cuando aún
 * no hay nada, para que una visita directa posterior no borre el anuncio que trajo a la persona.
 */
export function captureAttribution(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl: Attribution = {
      source: clean(params.get("utm_source"), 120),
      medium: clean(params.get("utm_medium"), 120),
      campaign: clean(params.get("utm_campaign"), 200),
      content: clean(params.get("utm_content"), 200),
      term: clean(params.get("utm_term"), 200),
      fbclid: clean(params.get("fbclid"), 300),
      gclid: clean(params.get("gclid"), 300),
    };
    const hasCampaign = Object.values(fromUrl).some(Boolean);

    const existing = readStored();
    if (!hasCampaign && existing) return;

    const referrer = clean(document.referrer, 300);
    let referrerHost: string | undefined;
    try {
      referrerHost = referrer ? new URL(referrer).hostname : undefined;
    } catch {
      referrerHost = undefined;
    }
    // Un referente del propio sitio no cuenta como origen.
    if (!hasCampaign && referrerHost === window.location.hostname) return;

    const data: Attribution = hasCampaign
      ? { ...fromUrl, landing: window.location.pathname, referrer }
      : referrerHost
        ? { source: referrerHost, medium: "referral", landing: window.location.pathname, referrer }
        : { source: "directo", medium: "none", landing: window.location.pathname };

    const stored: Stored = { at: Date.now(), data };
    window.localStorage.setItem(KEY, JSON.stringify(stored));
  } catch {
    // Sin almacenamiento (modo privado): simplemente no hay origen que guardar.
  }
}

function readStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed?.data || Date.now() - parsed.at > MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Origen guardado, listo para mandar con la reserva o el contacto. Indefinido si no hay. */
export function getAttribution(): Attribution | undefined {
  if (typeof window === "undefined") return undefined;
  return readStored()?.data;
}
