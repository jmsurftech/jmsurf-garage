import { createRoot } from "react-dom/client";
import { useId, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDialog } from "@/lib/useDialog";

/**
 * Promise-based dialogs, used like window.confirm / prompt / alert but styled (the system's own dialogs, never the browser's):
 *   if (!(await confirmAction({ title: "Delete quote?", danger: true }))) return;
 *   const name = await promptText({ title: "Name this template", defaultValue: "Job template" }); // null when cancelled
 *   await showNotice({ title: "Allow pop-ups", message: "…" });
 * Focus moves in (Cancel first on a destructive question), Tab stays inside, Escape cancels, focus returns to the opener.
 */
export function confirmAction(opts: { title: string; message?: string; confirmLabel?: string; danger?: boolean }): Promise<boolean> {
  return mount<boolean>((done) => <ConfirmBox {...opts} onDone={done} />);
}

export function promptText(opts: { title: string; message?: string; label?: string; defaultValue?: string; placeholder?: string; confirmLabel?: string; required?: boolean }): Promise<string | null> {
  return mount<string | null>((done) => <PromptBox {...opts} onDone={done} />);
}

export function showNotice(opts: { title: string; message?: string; danger?: boolean }): Promise<void> {
  return mount<void>((done) => <NoticeBox {...opts} onDone={() => done()} />);
}

function mount<T>(render: (done: (v: T) => void) => JSX.Element): Promise<T> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (v: T) => { resolve(v); setTimeout(() => { root.unmount(); host.remove(); }, 0); };
    root.render(render(done));
  });
}

function Shell({ titleId, descId, role = "dialog", onCancel, children }: { titleId: string; descId?: string; role?: "dialog" | "alertdialog"; onCancel: () => void; children: React.ReactNode }) {
  const ref = useDialog<HTMLDivElement>(true, onCancel);
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm animate-in fade-in-0" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div ref={ref} tabIndex={-1} data-ui-dialog="" role={role} aria-modal="true" aria-labelledby={titleId} aria-describedby={descId}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)] outline-none animate-in zoom-in-95 fade-in-0">
        {children}
      </div>
    </div>
  );
}

function ConfirmBox({ title, message, confirmLabel = "Confirm", danger, onDone }: { title: string; message?: string; confirmLabel?: string; danger?: boolean; onDone: (v: boolean) => void }) {
  const id = useId();
  return (
    <Shell titleId={`${id}-t`} descId={message ? `${id}-d` : undefined} role="alertdialog" onCancel={() => onDone(false)}>
      <div className={`h-1.5 w-full ${danger ? "bg-gradient-to-r from-red-500 to-orange-400" : "bg-gradient-to-r from-primary to-primary/60"}`} />
      <div className="flex flex-col items-center px-6 pb-2 pt-6 text-center">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full ${danger ? "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400" : "bg-primary/10 text-primary"}`}>
          <AlertTriangle className="h-7 w-7" />
        </span>
        <h2 id={`${id}-t`} className="mt-4 font-display text-xl font-bold leading-tight">{title}</h2>
        {message && <p id={`${id}-d`} className="mt-2 text-sm text-muted-foreground">{message}</p>}
      </div>
      <div className="flex flex-col-reverse gap-2 p-6 pt-4 sm:flex-row sm:justify-center">
        <Button variant="outline" onClick={() => onDone(false)} autoFocus data-autofocus="">Cancel</Button>
        <Button variant={danger ? "destructive" : "default"} onClick={() => onDone(true)}>{confirmLabel}</Button>
      </div>
    </Shell>
  );
}

function PromptBox({ title, message, label, defaultValue = "", placeholder, confirmLabel = "OK", required, onDone }: { title: string; message?: string; label?: string; defaultValue?: string; placeholder?: string; confirmLabel?: string; required?: boolean; onDone: (v: string | null) => void }) {
  const id = useId();
  const [v, setV] = useState(defaultValue);
  const ok = !required || v.trim().length > 0;
  return (
    <Shell titleId={`${id}-t`} descId={message ? `${id}-d` : undefined} onCancel={() => onDone(null)}>
      <form className="px-6 pb-6 pt-6" onSubmit={(e) => { e.preventDefault(); if (ok) onDone(v); }}>
        <h2 id={`${id}-t`} className="font-display text-xl font-bold leading-tight">{title}</h2>
        {message && <p id={`${id}-d`} className="mt-2 text-sm text-muted-foreground">{message}</p>}
        <label className="mt-4 block">
          {label && <span className="mb-1 block text-sm font-medium">{label}</span>}
          <input className="fi" value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} autoFocus data-autofocus="" aria-label={label ? undefined : title} onFocus={(e) => e.currentTarget.select()} />
        </label>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onDone(null)}>Cancel</Button>
          <Button type="submit" disabled={!ok}>{confirmLabel}</Button>
        </div>
      </form>
    </Shell>
  );
}

function NoticeBox({ title, message, danger, onDone }: { title: string; message?: string; danger?: boolean; onDone: () => void }) {
  const id = useId();
  return (
    <Shell titleId={`${id}-t`} descId={message ? `${id}-d` : undefined} role={danger ? "alertdialog" : "dialog"} onCancel={onDone}>
      <div className="flex flex-col items-center px-6 pb-2 pt-6 text-center">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full ${danger ? "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400" : "bg-primary/10 text-primary"}`}>
          {danger ? <AlertTriangle className="h-7 w-7" /> : <Info className="h-7 w-7" />}
        </span>
        <h2 id={`${id}-t`} className="mt-4 font-display text-xl font-bold leading-tight">{title}</h2>
        {message && <p id={`${id}-d`} className="mt-2 text-sm text-muted-foreground">{message}</p>}
      </div>
      <div className="flex justify-center p-6 pt-4">
        <Button onClick={onDone} autoFocus data-autofocus="">OK</Button>
      </div>
    </Shell>
  );
}
