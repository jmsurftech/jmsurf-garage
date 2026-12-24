import { OrbSpinner, OrbLoader as OrbPanelLoader, type OrbState } from "@/components/orbs";
import { cn } from "@/lib/utils";
import { SectionLoader } from "@/components/Loader";

export type { OrbState };
export { OrbSpinner };

/**
 * Animated dotted orb (github.com/Jakubantalik/thinking-orbs, MIT, vendored in
 * components/orbs) for loading and "busy" states. size 64 for screens and
 * panels, 20 inline next to text. The dots follow the text colour around them,
 * so they read on light, dark and brand-coloured surfaces; `tint` colours them.
 */
export function Orb({ state = "working", size = 96, label, className, tint }: {
  state?: OrbState; size?: number; theme?: "auto" | "dark" | "light"; label?: string; className?: string; tint?: string;
}) {
  return <OrbSpinner state={state} label={label} tint={tint} className={cn("shrink-0", className)} style={{ width: size, height: size }} />;
}

/** Section / page-area loader: the shared JMSURF loader kit's orbit with a short caption, shown after 300 ms. */
export function OrbLoader({ label = "Loading…", className }: {
  label?: string; state?: OrbState; theme?: "auto" | "dark" | "light"; className?: string;
}) {
  return <SectionLoader className={className}>{label}</SectionLoader>;
}
/** The older dotted-orb panel loader, kept for decorative screens. */
export { OrbPanelLoader };

/** Large decorative orb (landing pages, empty states), brand-tinted by default. */
export function BrandOrb({ state = "breathing", size = 160, tint = "#a8121b", className }: {
  state?: OrbState; size?: number; tint?: string; className?: string;
}) {
  return <OrbSpinner decorative state={state} tint={tint} className={cn("pointer-events-none", className)} style={{ width: size, height: size }} />;
}
