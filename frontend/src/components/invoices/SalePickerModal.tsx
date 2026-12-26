import { useState } from "react";
import type { Sale } from "../../types";
import { Modal } from "../ui";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

export default function SalePickerModal({
  completedSales,
  invoicedBySaleId,
  onCreate,
  onClose,
}: {
  completedSales: Sale[];
  invoicedBySaleId: Map<string, string>;
  onCreate: (saleId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [busySaleId, setBusySaleId] = useState("");
  const [error, setError] = useState("");

  const handleSelect = async (saleId: string) => {
    setError("");
    setBusySaleId(saleId);
    try {
      await onCreate(saleId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create invoice.");
      setBusySaleId("");
    }
  };

  return (
    <Modal title="Create invoice from Completed sale" size="lg" hideFooter onClose={onClose}>
      <p className="mb-3 text-sm text-slate-600">
        Select a <strong>Completed</strong> sale to generate an immutable tax invoice. Each sale can have only one invoice.
      </p>

      {error && (
        <p role="alert" className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {!completedSales.length ? (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          No Completed sales available. Complete a sale in the Sales module first.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-md border border-slate-200">
          {completedSales.map((sale) => {
            const existingInvoiceId = invoicedBySaleId.get(sale.id);
            const alreadyInvoiced = Boolean(existingInvoiceId);
            const isBusy = busySaleId === sale.id;
            return (
              <li key={sale.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-brand">{sale.id}</span>
                    <span className="font-medium text-ink">{sale.customerName}</span>
                    {alreadyInvoiced && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        Invoiced ({existingInvoiceId})
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {sale.date} · {sale.items.length} {sale.items.length === 1 ? "item" : "items"} · Total {inr(sale.total)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={alreadyInvoiced || Boolean(busySaleId)}
                  className="rounded-md bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  onClick={() => void handleSelect(sale.id)}
                >
                  {alreadyInvoiced ? "Already invoiced" : isBusy ? "Creating…" : "Create invoice"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
