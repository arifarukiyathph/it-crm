import type { Quotation } from "../../types";
import { Modal } from "../ui";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

export default function QuotationPickerModal({
  acceptedQuotations,
  convertedByQuotationId,
  onSelect,
  onClose,
}: {
  acceptedQuotations: Quotation[];
  convertedByQuotationId: Map<string, string>;
  onSelect: (quotation: Quotation) => void;
  onClose: () => void;
}) {
  return (
    <Modal title="Create sale from Accepted quotation" size="lg" hideFooter onClose={onClose}>
      <p className="mb-3 text-sm text-slate-600">
        Select an <strong>Accepted</strong> quotation to pre-fill the new sale. Each quotation can only be converted once.
      </p>

      {!acceptedQuotations.length ? (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          No Accepted quotations found. Mark a quotation as Accepted in the Quotations module first.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-md border border-slate-200">
          {acceptedQuotations.map((qt) => {
            const existingSaleId = convertedByQuotationId.get(qt.id);
            const alreadyConverted = Boolean(existingSaleId);
            return (
              <li key={qt.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-brand">{qt.id}</span>
                    <span className="font-medium text-ink">{qt.customerName}</span>
                    {alreadyConverted && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        Converted ({existingSaleId})
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {qt.date} · {qt.items.length} {qt.items.length === 1 ? "item" : "items"} · Total {inr(qt.total)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={alreadyConverted}
                  className="rounded-md bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  onClick={() => onSelect(qt)}
                >
                  {alreadyConverted ? "Already converted" : "Use quotation"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
