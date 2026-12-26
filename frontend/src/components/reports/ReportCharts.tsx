import { ArcElement, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import type { Point } from "../../types";

Chart.register(BarElement, CategoryScale, LinearScale, ArcElement, Tooltip, Legend);

export const REPORT_COLORS = ["#0F6E8C", "#14213D", "#D69E2E", "#7C9885", "#DC2626", "#64748B"];

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

export function ReportBarChart({
  title,
  data,
  datasetLabel,
  color = REPORT_COLORS[0],
  currency = false,
  emptyMessage = "No data available for the selected date range.",
}: {
  title: string;
  data: Point[];
  datasetLabel: string;
  color?: string | string[];
  currency?: boolean;
  emptyMessage?: string;
}) {
  const hasValues = data.some((d) => d.value > 0);
  if (!data.length || !hasValues) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="h-64">
      <Bar
        aria-label={title}
        options={{
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: currency
                ? { label: (ctx) => `${datasetLabel}: ${inr(Number(ctx.raw ?? 0))}` }
                : undefined,
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: currency
                ? { callback: (value) => inr(Number(value)) }
                : { precision: 0 },
            },
          },
        }}
        data={{
          labels: data.map((d) => d.label),
          datasets: [
            {
              label: datasetLabel,
              data: data.map((d) => d.value),
              backgroundColor: color,
            },
          ],
        }}
      />
    </div>
  );
}

export function ReportDoughnutChart({
  title,
  data,
  colors = REPORT_COLORS,
  currency = false,
  emptyMessage = "No data available for the selected date range.",
}: {
  title: string;
  data: Point[];
  colors?: string[];
  currency?: boolean;
  emptyMessage?: string;
}) {
  const hasValues = data.some((d) => d.value > 0);
  if (!data.length || !hasValues) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="h-64">
      <Doughnut
        aria-label={title}
        options={{
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "bottom" },
            tooltip: {
              callbacks: currency
                ? { label: (ctx) => `${ctx.label}: ${inr(Number(ctx.raw ?? 0))}` }
                : undefined,
            },
          },
        }}
        data={{
          labels: data.map((d) => d.label),
          datasets: [
            {
              data: data.map((d) => d.value),
              backgroundColor: colors.slice(0, data.length),
            },
          ],
        }}
      />
    </div>
  );
}
