import { useEffect, type ReactNode } from "react";

export const fieldClass =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

export const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
    {title && <h2 className="mb-3 font-semibold">{title}</h2>}
    {children}
  </section>
);

export const StatCard = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <Card>
    <p className="text-sm text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    <p className="mt-1 text-xs text-slate-500">{note}</p>
  </Card>
);

const tones: Record<string, string> = {
  Open: "bg-amber-100 text-amber-800",
  "In progress": "bg-sky-100 text-sky-800",
  Completed: "bg-emerald-100 text-emerald-800",
  Active: "bg-emerald-100 text-emerald-800",
  Inactive: "bg-slate-100 text-slate-700",
};
export const StatusBadge = ({ status }: { status: string }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[status] ?? "bg-slate-100 text-slate-700"}`}>{status}</span>
);

export function Modal({
  title,
  onClose,
  children,
  size = "md",
  hideFooter = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg";
  hideFooter?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const width = size === "lg" ? "max-w-2xl" : "max-w-md";
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[90vh] w-full overflow-y-auto ${width} rounded-lg bg-white p-5 shadow-lg`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          {hideFooter && (
            <button
              type="button"
              aria-label="Close dialog"
              className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-ink"
              onClick={onClose}
            >
              Close
            </button>
          )}
        </div>
        {children}
        {!hideFooter && (
          <button autoFocus className="mt-4 rounded-md bg-brand px-4 py-2 text-sm text-white" onClick={onClose}>
            Close
          </button>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  busy = false,
  error,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel} hideFooter>
      <p className="text-sm text-slate-600">{message}</p>
      {error && (
        <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:opacity-60"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          autoFocus
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
