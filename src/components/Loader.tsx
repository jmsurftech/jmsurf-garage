// JMSURF loader kit — React wrapper. Needs jm-loaders.css imported once.
import type { ReactNode } from "react";
import { useFirstLoad } from "@/hooks/useFirstLoad";

type Kind = "sweep" | "dots" | "pulse" | "orbit";
type Size = "sm" | "md" | "lg" | "xl";

/** Small animated loader. Colour comes from the surrounding text colour. */
export function Loader({ kind = "sweep", size = "md", label = "Loading", className = "" }: { kind?: Kind; size?: Size; label?: string; className?: string }) {
  return (
    <span className={`jm-ld jm-ld-${kind}${size !== "md" ? ` is-${size}` : ""} ${className}`} role="status">
      {kind === "dots" ? (<><i /><i /><i /></>) : null}
      <span className="jm-ld-label">{label}</span>
    </span>
  );
}

/** Centred loader for a card, panel, drawer or tab body. Appears only after 300 ms. */
export function SectionLoader({ children = "Loading…", className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <div className={`jm-ld-section jm-wait ${className}`} role="status">
      <span className="jm-ld jm-ld-orbit is-lg" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

/** Thin bar along the top of a section while it refreshes. */
export function LoadingBar({ label = "Loading", className = "" }: { label?: string; className?: string }) {
  return <span className={`jm-ld-bar ${className}`} role="progressbar" aria-label={label} />;
}

/** Skeleton rows for a table or list. */
export function SkeletonRows({ rows = 5, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`grid gap-2 ${className}`} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <span key={i} className="jm-skel is-row" />)}
    </div>
  );
}

/** For a "No … yet" line: a small loader until the screen's first answers are in, then the line itself. */
export function AfterLoad({ children }: { children: ReactNode }) {
  return useFirstLoad() ? <span className="jm-wait inline-flex"><Loader kind="dots" /></span> : <>{children}</>;
}

/** Thin bar at the top of a page while its first answers are on the way; steps aside when the page shows its own loader. */
export function PageProgress() {
  return useFirstLoad() ? <div className="page-progress jm-wait"><LoadingBar /></div> : null;
}
