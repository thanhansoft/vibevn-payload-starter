// The business's logo and name, by the rules of Payload's "Nhận diện thương
// hiệu" settings:
// - "Tên thương hiệu (Hiển thị)" (shortName) is the text beside the logo; a "|"
//   splits it into two lines (the second replaces the slogan).
// - hideBrandName hides that text (for wide logos that already hold the name).
//   With no logo uploaded the text always shows, beside the initials.
// - logoBackdrop, on dark backgrounds (the footer): "plate" puts the logo on a
//   white rounded plate, "white" turns a one-colour logo white, "none" keeps it.
import { brandLines, logoBackdrop } from "@/lib/brand";
import type { Shell } from "@/lib/vibevn/payload-client";

export function Brand({
  branding,
  dark = false,
  logoOnly = false,
}: {
  branding: Shell["branding"];
  // On a dark background the logo backdrop applies.
  dark?: boolean;
  // The footer writes the company name itself.
  logoOnly?: boolean;
}) {
  const { title, subtitle, split } = brandLines(branding);
  const showText = !branding.logoUrl || (!logoOnly && !branding.hideBrandName);
  const backdrop = dark ? logoBackdrop(branding.logoBackdrop) : "none";
  return (
    <>
      {branding.logoUrl ? (
        <span
          className={`logo-box${showText ? "" : " logo-wide"}${
            backdrop === "none" ? "" : ` logo-${backdrop}`
          }`}
        >
          <img
            src={branding.logoUrl}
            // The name is in the text beside it, unless that is hidden.
            alt={showText ? "" : title}
            height="44"
            className="logo"
          />
        </span>
      ) : (
        <span className="logo-mark" aria-hidden="true">
          {branding.fallbackInitials || (title || "V").slice(0, 1)}
        </span>
      )}
      {showText && (
        <span className={split ? "brand-text brand-split" : "brand-text"}>
          <strong>{title}</strong>
          {subtitle ? <small>{subtitle}</small> : null}
        </span>
      )}
    </>
  );
}
