/**
 * Screen-reader names for form fields whose visible label sits beside them without being linked
 * (label column + field column, table cells, filter menus). The name is the text a sighted person
 * reads: the label next to the field, the table column, or the menu's first choice.
 * Fields that already have a label, aria-label or placeholder are left alone.
 */
const FIELDS = "select, textarea, input:not([type=hidden], [type=submit], [type=button], [type=file]), button[role=switch], button[role=checkbox]";

const clean = (t: string | null | undefined) => (t || "").replace(/\s+/g, " ").replace(/[*:]\s*$/, "").trim();
/** A unit in front of an amount ("KES", "%") is not the field's name. */
const usable = (t: string) => t.length > 1 && t.length <= 110 && !/^([A-Z]{3}|KSh|[\d\W]+)$/.test(t);

function beside(el: Element): string {
  let at: Element | null = el;
  for (let up = 0; at && up < 4 && at !== document.body; up++, at = at.parentElement) {
    for (let s = at.previousElementSibling; s; s = s.previousElementSibling) {
      if (s.matches(FIELDS) || s.querySelector(FIELDS)) break;
      const t = clean(s.textContent);
      if (usable(t)) return t;
    }
    if (at.matches("tr, form, section, [role=dialog]")) return "";
  }
  return "";
}

function column(el: Element): string {
  const cell = el.closest("td");
  const table = cell?.closest("table");
  if (!cell || !table) return "";
  return clean(cell.getAttribute("data-label") || table.querySelectorAll("thead tr:last-child th")[cell.cellIndex]?.textContent);
}

export function fieldName(el: HTMLElement): string {
  const own = el as HTMLInputElement;
  const t = column(el) || beside(el);
  if (usable(t)) return t;
  if (el instanceof HTMLTextAreaElement || el.getAttribute("role") === "switch") return clean(el.closest("section, [role=dialog]")?.querySelector("h2, h3")?.textContent);
  if (el instanceof HTMLSelectElement) return clean(el.options[0]?.textContent) || "Choose";
  return ({ date: "Date", month: "Month", time: "Time", "datetime-local": "Date and time" } as Record<string, string>)[own.type] || "";
}

function nameAll() {
  document.querySelectorAll<HTMLElement>(FIELDS).forEach((el) => {
    const f = el as HTMLInputElement;
    if (el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby") || el.title || f.placeholder) return;
    if (f.labels?.length && clean([...f.labels].map((l) => l.textContent).join(" "))) return;
    const n = fieldName(el);
    if (n) el.setAttribute("aria-label", n);
  });
}

/** Names fields now and whenever the screen changes, when the browser is idle. */
export function startFieldNames() {
  if (typeof MutationObserver === "undefined") return;
  let queued = false;
  const later = () => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; nameAll(); }, 400);
  };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  later();
}
