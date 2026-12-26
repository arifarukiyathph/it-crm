import type { ClaimStatus, WarrantyStatus } from "../../types";

const warrantyTones: Record<WarrantyStatus, string> = {
  Active: "bg-emerald-100 text-emerald-800",
  "Expiring soon": "bg-amber-100 text-amber-800",
  Expired: "bg-red-100 text-red-800",
};

export const WarrantyStatusBadge = ({ status }: { status: WarrantyStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${warrantyTones[status]}`}>
    {status}
  </span>
);

const claimTones: Record<ClaimStatus, string> = {
  Open: "bg-amber-100 text-amber-800",
  "In progress": "bg-sky-100 text-sky-800",
  Approved: "bg-indigo-100 text-indigo-800",
  Rejected: "bg-red-100 text-red-800",
  Resolved: "bg-emerald-100 text-emerald-800",
};

export const ClaimStatusBadge = ({ status }: { status: ClaimStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${claimTones[status]}`}>
    {status}
  </span>
);
