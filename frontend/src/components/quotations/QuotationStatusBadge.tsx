import type { QuotationStatus } from "../../types";

const tones: Record<QuotationStatus, string> = {
  Draft: "bg-slate-100 text-slate-700",
  Sent: "bg-sky-100 text-sky-800",
  Accepted: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-red-100 text-red-800",
};

export const QuotationStatusBadge = ({ status }: { status: QuotationStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[status]}`}>
    {status}
  </span>
);
