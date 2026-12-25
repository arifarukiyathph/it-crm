import type { PurchaseStatus } from "../../types";

const tones: Record<PurchaseStatus, string> = {
  Ordered: "bg-sky-100 text-sky-800",
  Received: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-slate-100 text-slate-700",
};

export const PurchaseStatusBadge = ({ status }: { status: PurchaseStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[status]}`}>
    {status}
  </span>
);
