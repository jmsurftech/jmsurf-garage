import { useEffect, useRef, useState, type HTMLAttributes } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The last element focused outside any dialog, so focus can go back to it when a dialog closes. */
let lastOutside: HTMLElement | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("focusin", (e) => {
    const t = e.target as HTMLElement | null;
    if (t && t.closest && !t.closest("[data-ui-dialog]")) lastOutside = t;
  }, true);
}

/**
 * Dialog behaviour for overlays that are not Radix dialogs (Apple HIG pass 2026-12-24):
 * focus moves into the panel when it opens (an element marked data-autofocus or autoFocus, else the
 * panel itself, so a phone keyboard does not pop up), Tab stays inside, Escape closes, and focus goes
 * back to whatever opened it. Give the panel tabIndex={-1}.
 */
export function useDialog<T extends HTMLElement>(open: boolean, onClose?: () => void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const panel = ref.current;
    if (!panel) return;
    // What opened it: the focused element, or (when a field inside already took focus with autoFocus) the last one focused outside.
    const active = document.activeElement as HTMLElement | null;
    const opener = active && !panel.contains(active) ? active : lastOutside;
    if (!panel.contains(document.activeElement)) {
      const first = panel.querySelector<HTMLElement>("[data-autofocus]");
      (first ?? panel).focus({ preventScroll: true });
    }

    const onKey = (e: KeyboardEvent) => {
      // Only the top-most open dialog reacts.
      const all = document.querySelectorAll("[data-ui-dialog]");
      if (all.length && all[all.length - 1] !== panel) return;
      // A menu, list or picker opened from the dialog (rendered elsewhere in the page) handles its own keys.
      const t = e.target as Node | null;
      if (t && t !== document.body && !panel.contains(t)) return;
      if (e.key === "Escape" && close.current) {
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const a = items[0];
      const z = items[items.length - 1];
      const now = document.activeElement;
      if (e.shiftKey && (now === a || now === panel)) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && now === z) {
        e.preventDefault();
        a.focus();
      } else if (!panel.contains(now)) {
        e.preventDefault();
        a.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [open]);

  return ref;
}

/** Smooth scrolling only when the person has not asked for less motion. */
export function scrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/** True while the window is at least `px` wide (follows resizes). */
export function useMinWidth(px: number) {
  const q = `(min-width: ${px}px)`;
  const [on, setOn] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const f = () => setOn(m.matches);
    f();
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, [q]);
  return on;
}

/** `inert` for a panel that is off-screen (React 18 has no typed prop for it): Tab and screen readers skip it. */
export function inertIf(on: boolean): HTMLAttributes<HTMLElement> {
  return (on ? { inert: "" } : {}) as unknown as HTMLAttributes<HTMLElement>;
}
