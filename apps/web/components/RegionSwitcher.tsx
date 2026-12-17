import { Globe } from "lucide-react";
import { PRICING_REGION_LABEL, PRICING_REGIONS, type PricingRegion } from "@naty/shared";

/** Enlaces para cambiar el país a mano, por si la detección automática se equivoca. */
export function RegionSwitcher({ region, path }: { region: PricingRegion; path: string }) {
  return (
    <p
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: ".5rem .9rem",
        fontSize: ".82rem",
        color: "var(--muted)",
        margin: "1.2rem 0 0",
      }}
    >
      <Globe size={14} aria-hidden="true" />
      <span>Precios para:</span>
      {PRICING_REGIONS.map(option =>
        option === region ? (
          <strong key={option}>{PRICING_REGION_LABEL[option]}</strong>
        ) : (
          <a
            key={option}
            className="text-link"
            href={`/api/region?set=${option}&next=${encodeURIComponent(path)}`}
            rel="nofollow"
          >
            {PRICING_REGION_LABEL[option]}
          </a>
        )
      )}
    </p>
  );
}
