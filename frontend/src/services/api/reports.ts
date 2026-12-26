import type { ReportDateRange, ReportService, ReportsData } from "../../types";
import { get } from "./client";

function toQueryString(range?: ReportDateRange): string {
  if (!range) return "";
  const params = new URLSearchParams();
  if (range.from?.trim()) params.set("from", range.from.trim());
  if (range.to?.trim()) params.set("to", range.to.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoint:
 *   GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export const apiReportService: ReportService = {
  getReports: (dateRange) => get<ReportsData>(`/reports${toQueryString(dateRange)}`),
};
