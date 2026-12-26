import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BusinessHeaderBlock } from "../components/settings/BusinessHeaderBlock";
import { Card } from "../components/ui";
import { invoiceService, settingsService } from "../services";
import type { BusinessSettings, Invoice } from "../types";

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
  #printable-invoice,
  #printable-invoice * {
    visibility: visible !important;
  }
  #printable-invoice {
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
  #printable-invoice a {
    text-decoration: none !important;
    color: inherit !important;
  }
}
`;

export default function InvoiceDetails() {
  const { id } = useParams<{ id: string }>();

  const [invoice, setInvoice] = useState<Invoice>();
  const [settings, setSettings] = useState<BusinessSettings>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInvoice = useCallback(async () => {
    if (!id) {
      setError("Invalid invoice number.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [data, bizSettings] = await Promise.all([
        invoiceService.getById(id),
        settingsService.get(),
      ]);
      setInvoice(data);
      setSettings(bizSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load invoice.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadInvoice();
  }, [loadInvoice]);

  if (loading) return <p className="text-sm text-slate-500">Loading invoice…</p>;

  if (error || !invoice) {
    return (
      <div className="space-y-4">
        <Link to="/invoices" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to invoices
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Invoice not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <style>{printStyles}</style>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/invoices" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to invoices
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => window.print()}
          >
            Print invoice
          </button>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
            Issued · Locked
          </span>
        </div>
      </div>

      <article
        id="printable-invoice"
        className="rounded-lg border border-slate-200 bg-white p-6"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <BusinessHeaderBlock settings={settings} />
            <h1 className="text-2xl font-semibold text-ink">Tax Invoice</h1>
            <p className="font-mono text-sm font-semibold text-slate-700">{invoice.id}</p>
          </div>
          <div className="space-y-1 text-left sm:text-right">
            <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
              Issued
            </span>
            <p className="text-sm text-slate-600">
              Invoice date: <span className="font-medium tabular-nums text-ink">{invoice.date}</span>
            </p>
            <p className="text-sm text-slate-600">
              Sale ref:{" "}
              <Link to={`/sales/${encodeURIComponent(invoice.saleId)}`} className="font-mono font-medium text-brand hover:underline">
                {invoice.saleId}
              </Link>
            </p>
          </div>
        </header>

        <section className="my-5 grid gap-4 sm:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Billed to</h2>
            <p className="mt-1 font-medium text-ink">{invoice.customerName}</p>
            {invoice.customerCompany && <p className="text-sm text-slate-700">{invoice.customerCompany}</p>}
            <p className="font-mono text-xs text-slate-500">Customer ID: {invoice.customerId}</p>
            {invoice.customerAddress && (
              <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{invoice.customerAddress}</p>
            )}
            {(invoice.customerPhone || invoice.customerEmail) && (
              <p className="mt-1 text-sm text-slate-600">
                {invoice.customerPhone}
                {invoice.customerPhone && invoice.customerEmail ? " · " : ""}
                {invoice.customerEmail}
              </p>
            )}
            <p className="mt-1 text-sm text-slate-700">
              GSTIN:{" "}
              {invoice.customerGst ? (
                <span className="font-mono font-medium text-ink">{invoice.customerGst}</span>
              ) : (
                <span className="text-slate-400">Unregistered</span>
              )}
            </p>
          </div>
          <div className="sm:text-right">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Invoice summary</h2>
            <p className="mt-1 text-sm text-slate-600">
              Items: <span className="font-medium tabular-nums text-ink">{invoice.items.length}</span>
            </p>
            <p className="text-sm text-slate-600">
              Created: <span className="tabular-nums text-ink">{invoice.createdAt}</span>
            </p>
            <p className="text-sm text-slate-600">
              Currency: <span className="font-medium text-ink">INR</span>
            </p>
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Product</th>
                <th className="px-3 py-2 text-right font-medium">Qty</th>
                <th className="px-3 py-2 text-right font-medium">Price</th>
                <th className="px-3 py-2 text-right font-medium">Amount</th>
                <th className="px-3 py-2 text-right font-medium">GST %</th>
                <th className="px-3 py-2 text-right font-medium">GST amount</th>
                <th className="px-3 py-2 text-right font-medium">Line total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={item.productId} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-ink">{item.productName}</p>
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
            <dd className="tabular-nums text-ink">{inr(invoice.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Discount</dt>
            <dd className="tabular-nums text-ink">− {inr(invoice.discount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Taxable amount</dt>
            <dd className="tabular-nums text-ink">{inr(invoice.taxableAmount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">GST total</dt>
            <dd className="tabular-nums text-ink">{inr(invoice.gstTotal)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 text-base font-semibold">
            <dt className="text-ink">Grand total</dt>
            <dd className="tabular-nums text-ink">{inr(invoice.total)}</dd>
          </div>
        </dl>

        <footer className="mt-8 border-t border-slate-100 pt-3 text-xs text-slate-500">
          This is a computer-generated invoice issued from completed sale {invoice.saleId}. Once issued, invoices cannot be edited or deleted.
        </footer>
      </article>
    </div>
  );
}
