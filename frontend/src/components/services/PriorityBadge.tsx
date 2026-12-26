import type { ServicePriority } from "../../types";

const tones: Record<ServicePriority, string> = {
  Low: "bg-slate-100 text-slate-700",
  Medium: "bg-sky-100 text-sky-800",
  High: "bg-amber-100 text-amber-800",
  Urgent: "bg-red-100 text-red-800",
};

export const PriorityBadge = ({ priority }: { priority: ServicePriority }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[priority]}`}>
    {priority}
  </span>
);
