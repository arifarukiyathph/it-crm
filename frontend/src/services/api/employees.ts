import type { Employee, EmployeeFilters, EmployeeInput, EmployeeService } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: EmployeeFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.department) params.set("department", filters.department);
  if (filters.status) params.set("status", filters.status);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET    /api/employees?q=&department=&status=
 *   GET    /api/employees/:id
 *   POST   /api/employees
 *   PUT    /api/employees/:id
 *   DELETE /api/employees/:id
 */
export const apiEmployeeService: EmployeeService = {
  list: (filters) => get<Employee[]>(`/employees${toQueryString(filters)}`),
  getById: (id) => get<Employee>(`/employees/${encodeURIComponent(id)}`),
  create: (input: EmployeeInput) => post<Employee>("/employees", input),
  update: (id, input: EmployeeInput) => put<Employee>(`/employees/${encodeURIComponent(id)}`, input),
  remove: (id) => del<void>(`/employees/${encodeURIComponent(id)}`),
};
