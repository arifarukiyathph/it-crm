import type { SaleStatus } from "../../types";

const tones: Record<SaleStatus, string> = {
  Pending: "bg-amber-100 text-amber-800",
  Completed: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-slate-100 text-slate-700",
};

export const SaleStatusBadge = ({ status }: { status: SaleStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[status]}`}>
    {status}
  </span>
);
