// JMSURF floating actions (owner 12-11): "Back to top" above the WhatsApp button, same design on every JMSURF system.
// Styles: .jm-fab / .jm-top / .jm-wa in src/index.css. One wrapper, so a page never gets two.
import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { track } from "@/lib/tracking";
import { WA_GLYPH_PATH, waFloatHref } from "@/lib/waFloat";

function toTop() {
  const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  const t = (document.querySelector("main h1") || document.querySelector("h1") || document.querySelector("main")) as HTMLElement | null;
  if (!t) return;
  if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
  try { t.focus({ preventScroll: true }); } catch { t.focus(); }
}

export default function FloatingActions({ text, number }: { text: string; number?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const u = () => setShow((window.scrollY || document.documentElement.scrollTop) > 400);
    window.addEventListener("scroll", u, { passive: true });
    u();
    return () => window.removeEventListener("scroll", u);
  }, []);
  return (
    <div className="jm-fab">
      <button type="button" className={show ? "jm-top jm-top--show" : "jm-top"} aria-label="Back to top" onClick={toTop}>
        <span className="jm-top__btn"><ArrowUp aria-hidden="true" focusable="false" /></span>
        <span className="jm-top__label" aria-hidden="true">Back to top</span>
      </button>
      <a className="jm-wa" href={waFloatHref(text, number)} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
        onClick={() => track("Contact", { method: "whatsapp" })}>
        <span className="jm-wa__btn"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={WA_GLYPH_PATH} /></svg></span>
        <span className="jm-wa__label">Chat with us</span>
      </a>
    </div>
  );
}
