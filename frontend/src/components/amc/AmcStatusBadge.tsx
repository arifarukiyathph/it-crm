import type { AmcStatus } from "../../types";

const tones: Record<AmcStatus, string> = {
  Upcoming: "bg-sky-100 text-sky-800",
  Active: "bg-emerald-100 text-emerald-800",
  "Expiring soon": "bg-amber-100 text-amber-800",
  Expired: "bg-red-100 text-red-800",
  Cancelled: "bg-slate-100 text-slate-700",
};

export const AmcStatusBadge = ({ status }: { status: AmcStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[status]}`}>
    {status}
  </span>
);
