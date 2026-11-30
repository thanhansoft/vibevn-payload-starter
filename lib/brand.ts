// Payload's brand settings, read the way components/brand.tsx draws them.
import type { Shell } from "@/lib/vibevn/payload-client";

export type LogoBackdrop = "none" | "plate" | "white";

export function brandLines(branding: Shell["branding"]) {
  const name = (branding.shortName || branding.fullName || "").trim();
  const [first = "", ...rest] = name.split("|").map((part) => part.trim());
  const second = rest.filter(Boolean).join(" ");
  return {
    title: first || name,
    subtitle: name.includes("|") ? second : branding.slogan || "",
    // A "|" name: both lines are the name, drawn alike (bold, same width).
    split: name.includes("|") && !!second,
  };
}

export function logoBackdrop(value: unknown): LogoBackdrop {
  return value === "plate" || value === "white" ? value : "none";
}
