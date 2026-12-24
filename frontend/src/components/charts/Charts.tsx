import { BarElement, CategoryScale, Chart, Legend, LinearScale, ArcElement, Tooltip } from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import type { Point } from "../../types";

Chart.register(BarElement, CategoryScale, LinearScale, ArcElement, Tooltip, Legend);
const colors = ["#0F6E8C", "#14213D", "#D69E2E", "#7C9885"];

export const SalesChart = ({ data }: { data: Point[] }) => (
  <div className="h-64"><Bar aria-label="Monthly sales" options={{ maintainAspectRatio: false }}
    data={{ labels: data.map((d) => d.label), datasets: [{ label: "Sales (₹)", data: data.map((d) => d.value), backgroundColor: colors[0] }] }} /></div>
);
export const ServiceChart = ({ data }: { data: Point[] }) => (
  <div className="h-64"><Doughnut aria-label="Service requests by category" options={{ maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }}
    data={{ labels: data.map((d) => d.label), datasets: [{ data: data.map((d) => d.value), backgroundColor: colors }] }} /></div>
);
