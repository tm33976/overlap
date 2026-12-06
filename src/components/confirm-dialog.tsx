"use client";

import { AlertTriangle, HelpCircle } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button, cn } from "./ui";

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  secondaryAction,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  secondaryAction?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal() focuses the first button; the safe default is Cancel.
      dialog.querySelector<HTMLButtonElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const Icon = tone === "danger" ? AlertTriangle : HelpCircle;

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="m-auto w-[min(480px,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-[2px] open:animate-rise"
    >
      <div className="flex gap-3.5 p-5">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", tone === "danger" ? "bg-rose-50 text-rose-600" : "bg-brand-50 text-brand-600")}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 id={titleId} className="text-[15px] font-semibold text-ink">
            {title}
          </h2>
          <div id={bodyId} className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {children}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-line bg-slate-50 px-5 py-3">
        {secondaryAction && <div className="mr-auto">{secondaryAction}</div>}
        <Button variant="secondary" data-autofocus onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant={tone === "danger" ? "destructive" : "primary"} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
