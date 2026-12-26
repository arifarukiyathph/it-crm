import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PaymentMethodBadge, PaymentStatusBadge } from "../components/payments/PaymentBadges";
import { Card } from "../components/ui";
import { paymentService } from "../services";
import type { Payment } from "../types";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function PaymentDetails() {
  const { id } = useParams<{ id: string }>();

  const [payment, setPayment] = useState<Payment>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPayment = useCallback(async () => {
    if (!id) {
      setError("Invalid payment ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await paymentService.getById(id);
      setPayment(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load payment.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadPayment();
  }, [loadPayment]);

  if (loading) return <p className="text-sm text-slate-500">Loading payment…</p>;

  if (error || !payment) {
    return (
      <div className="space-y-4">
        <Link to="/payments" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to payments
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Payment not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/payments" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to payments
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{payment.id}</h1>
            <PaymentMethodBadge method={payment.method} />
            <PaymentStatusBadge status={payment.invoicePaymentStatus} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Invoice:{" "}
            <Link to={`/invoices/${encodeURIComponent(payment.invoiceId)}`} className="font-mono font-medium text-brand hover:underline">
              {payment.invoiceId}
            </Link>{" "}
            · {payment.customerName} · {payment.date}
          </p>
        </div>
        <span className="text-2xl font-semibold tabular-nums text-emerald-700">{inr(payment.amount)}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Payment details">
          <dl>
            <DetailRow label="Payment ID" value={<span className="font-mono font-medium">{payment.id}</span>} />
            <DetailRow label="Date" value={<span className="tabular-nums">{payment.date}</span>} />
            <DetailRow label="Amount" value={<span className="font-semibold tabular-nums text-emerald-700">{inr(payment.amount)}</span>} />
            <DetailRow label="Method" value={<PaymentMethodBadge method={payment.method} />} />
            <DetailRow label="Reference note" value={payment.referenceNote} />
          </dl>
        </Card>

        <Card title="Linked invoice status">
          <dl>
            <DetailRow
              label="Invoice No."
              value={
                <Link to={`/invoices/${encodeURIComponent(payment.invoiceId)}`} className="font-mono font-medium text-brand hover:underline">
                  {payment.invoiceId}
                </Link>
              }
            />
            <DetailRow label="Customer" value={payment.customerName} />
            <DetailRow label="Invoice total" value={<span className="tabular-nums">{inr(payment.invoiceTotal)}</span>} />
            <DetailRow label="Total paid" value={<span className="tabular-nums text-emerald-700">{inr(payment.invoicePaidAmount)}</span>} />
            <DetailRow label="Remaining balance" value={<span className="font-semibold tabular-nums">{inr(payment.invoiceBalanceAmount)}</span>} />
            <DetailRow label="Payment status" value={<PaymentStatusBadge status={payment.invoicePaymentStatus} />} />
          </dl>
        </Card>
      </div>
    </div>
  );
}
