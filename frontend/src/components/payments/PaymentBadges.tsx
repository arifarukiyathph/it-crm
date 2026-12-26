import type { InvoicePaymentStatus, PaymentMethod } from "../../types";

const statusTones: Record<InvoicePaymentStatus, string> = {
  Unpaid: "bg-red-100 text-red-800",
  "Partially paid": "bg-amber-100 text-amber-800",
  Paid: "bg-emerald-100 text-emerald-800",
};

export const PaymentStatusBadge = ({ status }: { status: InvoicePaymentStatus }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${statusTones[status]}`}>
    {status}
  </span>
);

const methodTones: Record<PaymentMethod, string> = {
  Cash: "bg-slate-100 text-slate-700",
  UPI: "bg-sky-100 text-sky-800",
  Card: "bg-indigo-100 text-indigo-800",
  "Bank transfer": "bg-emerald-100 text-emerald-800",
};

export const PaymentMethodBadge = ({ method }: { method: PaymentMethod }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${methodTones[method]}`}>
    {method}
  </span>
);
