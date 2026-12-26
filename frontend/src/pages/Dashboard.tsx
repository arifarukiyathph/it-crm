import { useCallback, useEffect, useState } from "react";
import { Bar } from "react-chartjs-2";
import { Link } from "react-router-dom";
import { SalesChart, ServiceChart } from "../components/charts/Charts";
import { Card, Modal, StatCard, StatusBadge } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { amcService, customerService, dashboardService, inventoryService, paymentService, saleService } from "../services";
import {
  categories,
  customerTypes,
  statuses,
  type Customer,
  type DashboardData,
  type Point,
  type Sale,
  type ServiceRequest,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
const chartColors = ["#0F6E8C", "#14213D", "#D69E2E", "#7C9885"];
const columns: Column<ServiceRequest>[] = [
  { header: "Request", cell: (r) => r.id },
  {
    header: "Customer",
    cell: (r) => (
      <div className="min-w-[150px]">
        {r.customerExists !== false ? (
          <Link to={`/customers/${encodeURIComponent(r.customerId)}`} className="font-medium text-ink hover:text-brand hover:underline">
            {r.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{r.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{r.customerId}</p>
      </div>
    ),
  },
  { header: "Category", cell: (r) => r.category },
  { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
  { header: "Date", cell: (r) => r.date },
];
const field = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export default function Dashboard() {
  const [data, setData] = useState<DashboardData>();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customersError, setCustomersError] = useState("");
  const [lowStockCount, setLowStockCount] = useState<number>();
  const [lowStockError, setLowStockError] = useState("");
  const [completedSales, setCompletedSales] = useState<Sale[]>([]);
  const [salesError, setSalesError] = useState("");
  const [outstandingBalance, setOutstandingBalance] = useState<number>();
  const [outstandingError, setOutstandingError] = useState("");
  const [amcExpiringCount, setAmcExpiringCount] = useState<number>();
  const [amcError, setAmcError] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<ServiceRequest>();
  const [matchingCustomers, setMatchingCustomers] = useState<Customer[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);

  const loadCustomers = useCallback(() => {
    customerService
      .list()
      .then((list) => {
        setCustomers(list);
        setCustomersError("");
      })
      .catch((e: Error) => setCustomersError(e.message));
  }, []);

  const loadLowStock = useCallback(() => {
    inventoryService
      .getSummary()
      .then((summary) => {
        setLowStockCount(summary.lowStock);
        setLowStockError("");
      })
      .catch((e: Error) => setLowStockError(e.message));
  }, []);

  const loadCompletedSales = useCallback(() => {
    saleService
      .list({ status: "Completed" })
      .then((list) => {
        setCompletedSales(list);
        setSalesError("");
      })
      .catch((e: Error) => setSalesError(e.message));
  }, []);

  const loadOutstanding = useCallback(() => {
    paymentService
      .getSummary()
      .then((summary) => {
        setOutstandingBalance(summary.totalOutstanding);
        setOutstandingError("");
      })
      .catch((e: Error) => setOutstandingError(e.message));
  }, []);

  const loadAmcExpiring = useCallback(() => {
    amcService
      .getSummary()
      .then((summary) => {
        setAmcExpiringCount(summary.expiringSoon);
        setAmcError("");
      })
      .catch((e: Error) => setAmcError(e.message));
  }, []);

  useEffect(() => {
    dashboardService.getDashboard().then(setData).catch((e: Error) => setError(e.message));
    loadCustomers();
    loadLowStock();
    loadCompletedSales();
    loadOutstanding();
    loadAmcExpiring();

    const onSync = () => {
      loadCustomers();
      loadLowStock();
      loadCompletedSales();
      loadOutstanding();
      loadAmcExpiring();
      dashboardService.getDashboard().then(setData).catch((e: Error) => setError(e.message));
    };
    window.addEventListener("focus", onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener("focus", onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [loadCustomers, loadLowStock, loadCompletedSales, loadOutstanding, loadAmcExpiring]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setMatchingCustomers([]);
      setCustomersLoading(false);
      return;
    }
    let cancelled = false;
    const lower = trimmed.toLowerCase();
    setCustomersLoading(true);
    customerService
      .list({ query: trimmed })
      .then((list) => {
        if (cancelled) return;
        setMatchingCustomers(list.filter((c) => `${c.id} ${c.name}`.toLowerCase().includes(lower)));
      })
      .catch(() => {
        if (!cancelled) setMatchingCustomers([]);
      })
      .finally(() => {
        if (!cancelled) setCustomersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  if (error) return <p role="alert" className="text-red-700">Could not load the dashboard: {error}. Reload to try again.</p>;
  if (!data) return <p className="text-slate-500">Loading dashboard…</p>;

  const totalCustomers = customers.length;
  const activeCustomers = customers.filter((c) => c.status === "Active").length;
  const inactiveCustomers = customers.filter((c) => c.status === "Inactive").length;
  const customerTypeCounts = customerTypes.map((type) => ({
    label: type,
    value: customers.filter((c) => c.type === type).length,
  }));

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const currentMonthLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(now);
  const monthlySales: Point[] = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("en-IN", { month: "short" }).format(d);
    const value = Math.round(
      completedSales
        .filter((s) => s.date.startsWith(key))
        .reduce((sum, s) => sum + s.total, 0),
    );
    return { label, value };
  });
  const salesThisMonth = completedSales
    .filter((s) => s.date.startsWith(currentMonthKey))
    .reduce((sum, s) => sum + s.total, 0);

  const q = query.trim().toLowerCase();
  const rows = data.requests.filter((r) =>
    `${r.id} ${r.customerId} ${r.customerName}`.toLowerCase().includes(q) && (!status || r.status === status) && (!category || r.category === category));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-slate-500">
          {useMock
            ? "All cards, charts, and tables are calculated from current module records (mock sample data stored locally in this browser)."
            : "All cards, charts, and tables use current module records."}
        </p>
      </div>

      <section aria-label="Customer overview" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Customer overview</h2>
          <Link to="/customers" className="text-sm font-medium text-brand hover:underline">Manage customers →</Link>
        </div>
        {customersError ? (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Could not load customer summary: {customersError}
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
              <StatCard label="Total customers" value={String(totalCustomers)} note="From customer records" />
              <StatCard label="Active customers" value={String(activeCustomers)} note="From customer records" />
              <StatCard label="Inactive customers" value={String(inactiveCustomers)} note="From customer records" />
            </div>
            <div className="min-w-0 lg:col-span-2">
              <Card title="Customers by type">
                <div className="h-64">
                  <Bar
                    aria-label="Customers by type"
                    options={{
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: { y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } } },
                    }}
                    data={{
                      labels: customerTypeCounts.map((d) => d.label),
                      datasets: [
                        {
                          label: "Customers",
                          data: customerTypeCounts.map((d) => d.value),
                          backgroundColor: chartColors,
                        },
                      ],
                    }}
                  />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-sm sm:grid-cols-4">
                  {customerTypeCounts.map((item) => (
                    <div key={item.label} className="rounded-md bg-slate-50 px-2.5 py-1.5">
                      <dt className="text-xs text-slate-500">{item.label}</dt>
                      <dd className="font-semibold tabular-nums text-ink">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </div>
          </div>
        )}
      </section>

      <section aria-label="Business overview" className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Business overview</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Sales this month"
            value={salesError ? "—" : inr(salesThisMonth)}
            note={salesError ? "Could not load completed sales" : `${currentMonthLabel} · From completed sales`}
          />
          <StatCard
            label="Outstanding payments"
            value={outstandingError ? "—" : outstandingBalance === undefined ? "…" : inr(outstandingBalance)}
            note={outstandingError ? "Could not load outstanding balance" : "Across unpaid invoices · From payment records"}
          />
          <StatCard
            label="Low stock items"
            value={lowStockError ? "—" : lowStockCount === undefined ? "…" : String(lowStockCount)}
            note={lowStockError ? "Could not load inventory count" : "1 to reorder level (excl. out of stock) · From inventory records"}
          />
          <StatCard
            label="AMCs expiring"
            value={amcError ? "—" : amcExpiringCount === undefined ? "…" : String(amcExpiringCount)}
            note={amcError ? "Could not load AMC count" : "In the next 30 days · From AMC records"}
          />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <Card title="Monthly sales (Completed sales)">
              {salesError ? (
                <p role="alert" className="text-sm text-red-700">Could not load monthly sales: {salesError}</p>
              ) : (
                <SalesChart data={monthlySales} />
              )}
            </Card>
          </div>
          <Card title="Service requests by category">
            <ServiceChart data={categories.map((c) => ({ label: c, value: data.requests.filter((r) => r.category === c).length }))} />
          </Card>
        </div>
        <Card title="Recent service requests">
          <div className="mb-3 flex flex-wrap gap-2">
            <input className={field} placeholder="Search request, customer ID or name" aria-label="Search requests" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className={field} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>{statuses.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className={field} aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          {q && (
            <div className="mb-4 rounded-md border border-slate-200 bg-slate-50 p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Matching customers</h3>
              {customersLoading ? (
                <p className="text-sm text-slate-500">Searching customers…</p>
              ) : matchingCustomers.length ? (
                <ul className="divide-y divide-slate-200">
                  {matchingCustomers.map((c) => (
                    <li key={c.id} className="py-1.5 first:pt-0 last:pb-0">
                      <Link
                        to={`/customers/${encodeURIComponent(c.id)}`}
                        className="flex flex-wrap items-center gap-2 text-sm hover:text-brand"
                      >
                        <span className="font-mono text-xs font-medium text-brand">{c.id}</span>
                        <span className="font-medium text-ink hover:underline">{c.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No matching customers.</p>
              )}
            </div>
          )}
          <DataTable
            columns={columns}
            rows={rows}
            onSelect={setSelected}
            emptyMessage={
              q && !customersLoading && matchingCustomers.length > 0 && !status && !category
                ? "This customer has no service requests yet."
                : undefined
            }
          />
        </Card>
      </section>

      {selected && (
        <Modal title={selected.id} onClose={() => setSelected(undefined)}>
          <p className="font-medium">
            {selected.customerExists !== false ? (
              <Link to={`/customers/${encodeURIComponent(selected.customerId)}`} className="text-brand hover:underline" onClick={() => setSelected(undefined)}>
                {selected.customerName}
              </Link>
            ) : (
              selected.customerName
            )}
          </p>
          <p className="font-mono text-xs text-slate-500">{selected.customerId}</p>
          <p className="my-2 text-sm text-slate-500">{selected.category}, {selected.date}</p>
          <StatusBadge status={selected.status} />
        </Modal>
      )}
    </div>
  );
}
