import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import QuotationFormModal from "../components/quotations/QuotationFormModal";
import { QuotationStatusBadge } from "../components/quotations/QuotationStatusBadge";
import { BusinessHeaderBlock } from "../components/settings/BusinessHeaderBlock";
import { Card, ConfirmDialog } from "../components/ui";
import { customerService, productService, quotationService, settingsService } from "../services";
import type { BusinessSettings, Customer, Product, Quotation, QuotationInput } from "../types";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const printStyles = `
@media print {
  body * {
    visibility: hidden !important;
  }
  #printable-quotation,
  #printable-quotation * {
    visibility: visible !important;
  }
  #printable-quotation {
    position: fixed !important;
    inset: 0 !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 24px !important;
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    background: #ffffff !important;
  }
  #printable-quotation a {
    text-decoration: none !important;
    color: inherit !important;
  }
}
`;

export default function QuotationDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [quotation, setQuotation] = useState<Quotation>();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadData = useCallback(async () => {
    if (!id) {
      setError("Invalid quotation ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [qt, customerRows, productRows, bizSettings] = await Promise.all([
        quotationService.getById(id),
        customerService.list(),
        productService.list(),
        settingsService.get(),
      ]);
      setQuotation(qt);
      setCustomers(customerRows);
      setProducts(productRows);
      setSettings(bizSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load quotation.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (input: QuotationInput) => {
    if (!quotation) return;
    const updated = await quotationService.update(quotation.id, input);
    setQuotation(updated);
    setEditOpen(false);
    setNotice("Quotation updated successfully.");
  };

  const handleDelete = async () => {
    if (!quotation) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await quotationService.remove(quotation.id);
      navigate("/quotations", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted quotation "${quotation.id}".`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete quotation.");
      setDeleting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) return <p className="text-sm text-slate-500">Loading quotation…</p>;

  if (error || !quotation) {
    return (
      <div className="space-y-4">
        <Link to="/quotations" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to quotations
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Quotation not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <style>{printStyles}</style>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/quotations" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to quotations
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50"
            onClick={handlePrint}
          >
            Print quotation
          </button>
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setEditOpen(true)}
          >
            Edit quotation
          </button>
          <button
            type="button"
            className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            onClick={() => {
              setDeleteError("");
              setDeleteOpen(true);
            }}
          >
            Delete
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          <span>{notice}</span>
          <button
            type="button"
            className="text-xs font-medium underline opacity-80 hover:opacity-100"
            onClick={() => setNotice("")}
          >
            Dismiss
          </button>
        </div>
      )}

      <article
        id="printable-quotation"
        className="rounded-lg border border-slate-200 bg-white p-6"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <BusinessHeaderBlock settings={settings} />
            <h1 className="text-2xl font-semibold text-ink">Quotation</h1>
            <p className="font-mono text-sm font-medium text-slate-600">{quotation.id}</p>
          </div>
          <div className="space-y-1 text-left sm:text-right">
            <QuotationStatusBadge status={quotation.status} />
            <p className="text-sm text-slate-600">
              Date: <span className="font-medium tabular-nums text-ink">{quotation.date}</span>
            </p>
            <p className="text-sm text-slate-600">
              Valid until: <span className="font-medium tabular-nums text-ink">{quotation.validUntil}</span>
            </p>
          </div>
        </header>

        <section className="my-5 grid gap-4 sm:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Prepared for</h2>
            <p className="mt-1 font-medium text-ink">
              {quotation.customerExists ? (
                <Link to={`/customers/${encodeURIComponent(quotation.customerId)}`} className="hover:text-brand hover:underline">
                  {quotation.customerName}
                </Link>
              ) : (
                quotation.customerName
              )}
            </p>
            {quotation.customerCompany && <p className="text-sm text-slate-700">{quotation.customerCompany}</p>}
            <p className="font-mono text-xs text-slate-500">Customer ID: {quotation.customerId}</p>
            {quotation.customerAddress && (
              <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{quotation.customerAddress}</p>
            )}
            {(quotation.customerPhone || quotation.customerEmail) && (
              <p className="mt-1 text-sm text-slate-600">
                {quotation.customerPhone}
                {quotation.customerPhone && quotation.customerEmail ? " · " : ""}
                {quotation.customerEmail}
              </p>
            )}
            {quotation.customerGst && (
              <p className="mt-1 font-mono text-xs text-slate-600">GSTIN: {quotation.customerGst}</p>
            )}
          </div>
          <div className="sm:text-right">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Summary</h2>
            <p className="mt-1 text-sm text-slate-600">
              Items: <span className="font-medium tabular-nums text-ink">{quotation.items.length}</span>
            </p>
            <p className="text-sm text-slate-600">
              Created: <span className="tabular-nums text-ink">{quotation.createdAt}</span>
            </p>
            <p className="text-sm text-slate-600">
              Updated: <span className="tabular-nums text-ink">{quotation.updatedAt}</span>
            </p>
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Product</th>
                <th className="px-3 py-2 text-right font-medium">Qty</th>
                <th className="px-3 py-2 text-right font-medium">Selling price</th>
                <th className="px-3 py-2 text-right font-medium">Amount</th>
                <th className="px-3 py-2 text-right font-medium">GST %</th>
                <th className="px-3 py-2 text-right font-medium">GST amount</th>
                <th className="px-3 py-2 text-right font-medium">Line total</th>
              </tr>
            </thead>
            <tbody>
              {quotation.items.map((item) => (
                <tr key={item.productId} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-2.5">
                    {item.productExists ? (
                      <Link to={`/products/${encodeURIComponent(item.productId)}`} className="font-medium text-ink hover:text-brand hover:underline">
                        {item.productName}
                      </Link>
                    ) : (
                      <span className="text-slate-500">{item.productName}</span>
                    )}
                    <p className="font-mono text-xs text-slate-500">
                      {item.productId}
                      {item.productCode ? ` · ${item.productCode}` : ""}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{inr(item.sellingPrice)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{inr(item.lineSubtotal)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{item.gstPercent}%</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{inr(item.lineGst)}</td>
                  <td className="px-3 py-2.5 text-right font-medium tabular-nums">{inr(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto mt-5 max-w-xs space-y-1.5 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Subtotal</dt>
            <dd className="tabular-nums text-ink">{inr(quotation.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Discount</dt>
            <dd className="tabular-nums text-ink">− {inr(quotation.discount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Taxable amount</dt>
            <dd className="tabular-nums text-ink">{inr(quotation.taxableAmount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">GST total</dt>
            <dd className="tabular-nums text-ink">{inr(quotation.gstTotal)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 text-base font-semibold">
            <dt className="text-ink">Grand total</dt>
            <dd className="tabular-nums text-ink">{inr(quotation.total)}</dd>
          </div>
        </dl>

        <footer className="mt-8 border-t border-slate-100 pt-3 text-xs text-slate-500">
          Prices are quoted in INR. GST is applied per product rate on the discounted taxable value. Valid until{" "}
          {quotation.validUntil}.
        </footer>
      </article>

      {editOpen && (
        <QuotationFormModal
          quotation={quotation}
          customers={customers}
          products={products}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete quotation"
          message={`Delete "${quotation.id}"? You will be redirected back to the quotations list.`}
          confirmLabel="Delete quotation"
          busy={deleting}
          error={deleteError}
          onConfirm={() => void handleDelete()}
          onCancel={() => {
            if (!deleting) {
              setDeleteError("");
              setDeleteOpen(false);
            }
          }}
        />
      )}
    </div>
  );
}
