import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SalesChart, ServiceChart } from "../components/charts/Charts";
import { Card, Modal, StatCard, StatusBadge } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { dashboardService, customerService } from "../services";
import { categories, statuses, type Customer, type DashboardData, type ServiceRequest } from "../types";

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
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
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<ServiceRequest>();
  const [matchingCustomers, setMatchingCustomers] = useState<Customer[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);

  useEffect(() => { dashboardService.getDashboard().then(setData).catch((e: Error) => setError(e.message)); }, []);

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

  const q = query.trim().toLowerCase();
  const rows = data.requests.filter((r) =>
    `${r.id} ${r.customerId} ${r.customerName}`.toLowerCase().includes(q) && (!status || r.status === status) && (!category || r.category === category));

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-semibold">Dashboard</h1><p className="text-sm text-slate-500">Showing sample data</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sales this month" value={inr(data.revenue)} note="December 2026" />
        <StatCard label="Outstanding payments" value={inr(data.outstanding)} note="Across unpaid invoices" />
        <StatCard label="Low stock items" value={String(data.lowStock)} note="Below reorder level" />
        <StatCard label="AMCs expiring" value={String(data.amcExpiring)} note="In the next 30 days" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2"><Card title="Monthly sales"><SalesChart data={data.sales} /></Card></div>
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
