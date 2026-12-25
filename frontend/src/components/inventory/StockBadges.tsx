import type { MovementType, StockStatus } from "../../types";

const stockTones: Record<StockStatus, string> = {
  "In stock": "bg-emerald-100 text-emerald-800",
  "Low stock": "bg-amber-100 text-amber-800",
  "Out of stock": "bg-red-100 text-red-800",
};

export const StockStatusBadge = ({ status }: { status: StockStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${stockTones[status]}`}>
    {status}
  </span>
);

const movementTones: Record<MovementType, string> = {
  "Stock in": "bg-emerald-100 text-emerald-800",
  "Stock out": "bg-amber-100 text-amber-800",
};

export const MovementTypeBadge = ({ type }: { type: MovementType }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${movementTones[type]}`}>
    {type}
  </span>
);
