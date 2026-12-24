import { JMSURF_SOCIALS } from "@/lib/jmsurfSocials";
import { getHostSlug } from "@/lib/host";
import { cn } from "@/lib/utils";
import { Mail } from "lucide-react";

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
    <ul className={cn("soc-row flex items-center", size === "md" ? "gap-2" : "gap-2 min-[400px]:gap-4", className)} aria-label="JMSURF Technologies on social media">
      {JMSURF_SOCIALS.map((s) => (
        <li key={s.url}>
          <a href={s.url} target="_blank" rel="noopener me" aria-label={s.label} title={s.name}
            className={cn("tap-44 inline-flex items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", box)}>
            <svg viewBox="0 0 24 24" width={icon} height={icon} fill="currentColor" aria-hidden="true" focusable="false"><path d={s.path} /></svg>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Thin bar above the website header: the info@ email link + the icon row (all screen sizes). */
export function SocialTopBar({ fixedLight }: { fixedLight?: boolean }) {
  if (getHostSlug()) return null;
  return (
    <div className={cn("soc-bar min-h-8 border-b", fixedLight
      ? "border-black/5 bg-[#f6f6f7] [&_a:hover]:bg-black/5 [&_a:hover]:text-[#15171c] [&_a]:text-[#15171c]/60 [&_p]:text-[#15171c]/60"
      : "border-border/60 bg-background/80 backdrop-blur-xl")}>
      <div className="mx-auto flex min-h-8 max-w-7xl items-center justify-end gap-2 px-4 sm:justify-between sm:px-6">
        <p className="hidden text-xs font-semibold text-muted-foreground sm:block"><a href="mailto:info@jmsurf.co.ke" className="inline-flex items-center gap-1 underline-offset-2 hover:underline"><Mail className="h-3 w-3 shrink-0" aria-hidden="true" />info@jmsurf.co.ke</a></p>
        <SocialIcons />
      </div>
    </div>
  );
}

/**
 * TechBehemoths verification badge, their bot checks it daily, keep it (owner 12-11).
 * Website (apex) only, like the icon row. Follow link on purpose (no nofollow).
 */
export function TechBehemothsBadge({ className }: { className?: string }) {
  if (getHostSlug()) return null;
  return (
    <a href="https://techbehemoths.com/company/jmsurf-technologies" target="_blank" rel="noopener" data-techbehemoths-verification
      className={cn("inline-flex items-center rounded bg-white px-2 py-1 opacity-90 transition-opacity hover:opacity-100", className)}>
      <img src="https://cdn.techbehemoths.com/public/static/validation/tb-verified-logo.svg" alt="TechBehemoths Verification" width={120} height={30} loading="lazy" className="h-[30px] w-auto" />
    </a>
  );
}
