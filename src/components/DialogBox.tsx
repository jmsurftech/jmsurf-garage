import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { useDialog } from "@/lib/useDialog";

/**
 * The panel of a hand-built pop-up (Apple HIG pass 2026-12-24): role="dialog", named by its title,
 * focus moves in on open, Tab stays inside, Escape closes, focus returns to what opened it.
 * Render it only while the pop-up is open.
 */
export const DialogBox = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { onClose?: () => void; label?: string }>(
  function DialogBox({ onClose, label, className, children, ...rest }, _fwd) {
    const ref = useDialog<HTMLDivElement>(true, onClose);
    return (
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} data-ui-dialog="" className={cn("outline-none", className)} {...rest}>
        {children}
      </div>
    );
  },
);
