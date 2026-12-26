import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PaymentMethodBadge, PaymentStatusBadge } from "../components/payments/PaymentBadges";
import PaymentFormModal from "../components/payments/PaymentFormModal";
import { Card, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { paymentService } from "../services";
import {
  invoicePaymentStatuses,
  paymentMethods,
  type InvoicePaymentFilters,
  type InvoicePaymentStatus,
  type InvoicePaymentSummary,
  type Payment,
  type PaymentFilters,
  type PaymentInput,
  type PaymentMethod,
  type PaymentSummary,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const balanceColumns: Column<InvoicePaymentSummary>[] = [
  {
    header: "Invoice No.",
    cell: (inv) => (
      <Link
        to={`/invoices/${encodeURIComponent(inv.invoiceId)}`}
        className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline"
      >
        {inv.invoiceId}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (inv) => (
      <div className="min-w-[160px]">
        <p className="font-medium text-ink">{inv.customerName}</p>
        <p className="font-mono text-xs text-slate-500">{inv.saleId}</p>
      </div>
    ),
  },
  {
    header: "Date",
    cell: (inv) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inv.date}</span>,
  },
  {
    header: "Invoice total",
    className: "text-right",
    cell: (inv) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(inv.invoiceTotal)}</span>,
  },
  {
    header: "Paid",
    className: "text-right",
    cell: (inv) => <span className="whitespace-nowrap tabular-nums text-emerald-700">{inr(inv.paidAmount)}</span>,
  },
  {
    header: "Balance",
    className: "text-right",
    cell: (inv) => (
      <span className={`whitespace-nowrap font-semibold tabular-nums ${inv.balanceAmount > 0 ? "text-ink" : "text-slate-400"}`}>
        {inr(inv.balanceAmount)}
      </span>
    ),
  },
  {
    header: "Status",
    cell: (inv) => <PaymentStatusBadge status={inv.paymentStatus} />,
  },
];

const paymentColumns: Column<Payment>[] = [
  {
    header: "Payment ID",
    cell: (p) => (
      <Link
        to={`/payments/${encodeURIComponent(p.id)}`}
        className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline"
      >
        {p.id}
      </Link>
    ),
  },
  {
    header: "Date",
    cell: (p) => <span className="whitespace-nowrap tabular-nums text-slate-700">{p.date}</span>,
  },
  {
    header: "Invoice",
    cell: (p) => (
      <div className="min-w-[140px]">
        <Link
          to={`/invoices/${encodeURIComponent(p.invoiceId)}`}
          className="font-mono text-xs font-medium text-brand hover:underline"
        >
          {p.invoiceId}
        </Link>
        <p className="text-xs text-slate-500">{p.customerName}</p>
      </div>
    ),
  },
  {
    header: "Method",
    cell: (p) => <PaymentMethodBadge method={p.method} />,
  },
  {
    header: "Amount",
    className: "text-right",
    cell: (p) => <span className="whitespace-nowrap font-semibold tabular-nums text-emerald-700">{inr(p.amount)}</span>,
  },
  {
    header: "Reference note",
    cell: (p) => <span className="text-slate-700">{p.referenceNote}</span>,
  },
];

export default function Payments() {
  const [allBalances, setAllBalances] = useState<InvoicePaymentSummary[]>([]);
  const [balances, setBalances] = useState<InvoicePaymentSummary[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [summary, setSummary] = useState<PaymentSummary>({
    totalCollected: 0,
    totalOutstanding: 0,
    unpaidInvoices: 0,
    partiallyPaidInvoices: 0,
    paidInvoices: 0,
    totalPayments: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [invQuery, setInvQuery] = useState("");
  const [invStatus, setInvStatus] = useState<InvoicePaymentStatus | "">("");

  const [payQuery, setPayQuery] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod | "">("");

  const [modalState, setModalState] = useState<{
    open: boolean;
    invoiceId?: string;
    lockInvoice?: boolean;
  }>({ open: false });
  const [notice, setNotice] = useState("");

  const loadData = useCallback(
    async (invFilters: InvoicePaymentFilters, payFilters: PaymentFilters) => {
      try {
        setLoadError("");
        const [allBalRows, filteredBalRows, paymentRows, nextSummary] = await Promise.all([
          paymentService.listInvoiceBalances(),
          paymentService.listInvoiceBalances(invFilters),
          paymentService.list(payFilters),
          paymentService.getSummary(),
        ]);
        setAllBalances(allBalRows);
        setBalances(filteredBalRows);
        setPayments(paymentRows);
        setSummary(nextSummary);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Failed to load payments.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadData(
      { query: invQuery, paymentStatus: invStatus },
      { query: payQuery, method: payMethod },
    );
  }, [loadData, invQuery, invStatus, payQuery, payMethod]);

  const refresh = () =>
    loadData(
      { query: invQuery, paymentStatus: invStatus },
      { query: payQuery, method: payMethod },
    );

  const handleRecordPayment = async (input: PaymentInput) => {
    const { payment, invoiceBalance } = await paymentService.record(input);
    setModalState({ open: false });
    setNotice(
      `Recorded payment "${payment.id}" of ${inr(payment.amount)} for ${invoiceBalance.invoiceId}. Status: ${invoiceBalance.paymentStatus} (balance ${inr(invoiceBalance.balanceAmount)}).`,
    );
    await refresh();
  };

  const hasUnpaid = allBalances.some((b) => b.balanceAmount > 0);
  const hasInvFilters = Boolean(invQuery.trim() || invStatus);
  const hasPayFilters = Boolean(payQuery.trim() || payMethod);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Payments</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Record full or partial invoice payments and track outstanding balances"
              : "Record full or partial invoice payments and track outstanding balances"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
          disabled={!hasUnpaid}
          title={!hasUnpaid ? "All invoices are paid in full" : undefined}
          onClick={() => setModalState({ open: true })}
        >
          + Record payment
        </button>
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total collected" value={inr(summary.totalCollected)} note={`${summary.totalPayments} recorded payments`} />
        <StatCard label="Outstanding balance" value={inr(summary.totalOutstanding)} note="Across unpaid invoices" />
        <StatCard label="Partially paid" value={String(summary.partiallyPaidInvoices)} note={`${summary.unpaidInvoices} unpaid`} />
        <StatCard label="Paid invoices" value={String(summary.paidInvoices)} note="Settled in full" />
      </div>

      <Card title="Invoice payment balances">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search invoice no., sale ID, customer…"
            aria-label="Search invoice balances"
            value={invQuery}
            onChange={(e) => setInvQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by payment status"
            value={invStatus}
            onChange={(e) => setInvStatus(e.target.value as InvoicePaymentStatus | "")}
          >
            <option value="">All statuses</option>
            {invoicePaymentStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {hasInvFilters && (
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => {
                setInvQuery("");
                setInvStatus("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <p className="mb-2 text-xs text-slate-500">
          {loading
            ? "Loading invoice balances…"
            : hasInvFilters
              ? `Showing ${balances.length} of ${allBalances.length} invoices`
              : `${allBalances.length} ${allBalances.length === 1 ? "invoice" : "invoices"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load payments: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading invoice balances…</p>
        ) : (
          <DataTable
            columns={balanceColumns}
            rows={balances}
            emptyMessage="No matching invoices. Change the search or filters."
            renderActions={(inv) =>
              inv.balanceAmount > 0 ? (
                <button
                  type="button"
                  className="font-medium text-brand hover:underline"
                  onClick={() =>
                    setModalState({ open: true, invoiceId: inv.invoiceId, lockInvoice: true })
                  }
                >
                  Record payment
                </button>
              ) : (
                <span className="text-xs text-slate-400">Paid</span>
              )
            }
          />
        )}
      </Card>

      <Card title="Payment history">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search payment ID, invoice, customer, ref…"
            aria-label="Search payment history"
            value={payQuery}
            onChange={(e) => setPayQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by payment method"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as PaymentMethod | "")}
          >
            <option value="">All methods</option>
            {paymentMethods.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          {hasPayFilters && (
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => {
                setPayQuery("");
                setPayMethod("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <p className="mb-2 text-xs text-slate-500">
          {payments.length} {payments.length === 1 ? "payment" : "payments"}
        </p>

        <DataTable
          columns={paymentColumns}
          rows={payments}
          emptyMessage="No matching payment records."
          renderActions={(p) => (
            <Link to={`/payments/${encodeURIComponent(p.id)}`} className="font-medium text-brand hover:underline">
              View
            </Link>
          )}
        />
      </Card>

      {modalState.open && (
        <PaymentFormModal
          invoiceBalances={allBalances}
          defaultInvoiceId={modalState.invoiceId}
          lockInvoice={modalState.lockInvoice}
          onSave={handleRecordPayment}
          onClose={() => setModalState({ open: false })}
        />
      )}
    </div>
  );
}
