import { JMSURF_SOCIALS } from "@/lib/jmsurfSocials";
import { getHostSlug } from "@/lib/host";
import { cn } from "@/lib/utils";

/**
 * JMSURF Technologies social profiles as a small icon row. Website (apex) only:
 * renders nothing on a company host or custom domain, so company websites, portals
 * and workspaces never show JMSURF's own links.
 */
export function SocialIcons({ className, size = "sm" }: { className?: string; size?: "sm" | "md" }) {
  if (getHostSlug()) return null;
  const box = size === "md" ? "h-9 w-9" : "h-7 w-7";
  const icon = size === "md" ? 16 : 14;
  return (
    <ul className={cn("flex items-center gap-0.5", className)} aria-label="JMSURF Technologies on social media">
      {JMSURF_SOCIALS.map((s) => (
        <li key={s.url}>
          <a href={s.url} target="_blank" rel="noopener me" aria-label={s.label} title={s.name}
            className={cn("inline-flex items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", box)}>
            <svg viewBox="0 0 24 24" width={icon} height={icon} fill="currentColor" aria-hidden="true" focusable="false"><path d={s.path} /></svg>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Thin bar above the website header: "Follow JMSURF" + the icon row (all screen sizes). */
export function SocialTopBar({ fixedLight }: { fixedLight?: boolean }) {
  if (getHostSlug()) return null;
  return (
    <div className={cn("h-8 border-b", fixedLight
      ? "border-black/5 bg-[#f6f6f7] [&_a:hover]:bg-black/5 [&_a:hover]:text-[#15171c] [&_a]:text-[#15171c]/60 [&_p]:text-[#15171c]/60"
      : "border-border/60 bg-background/80 backdrop-blur-xl")}>
      <div className="mx-auto flex h-8 max-w-7xl items-center justify-end gap-2 px-4 sm:justify-between sm:px-6">
        <p className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:block">Follow JMSURF Technologies</p>
        <SocialIcons />
      </div>
    </div>
  );
}
