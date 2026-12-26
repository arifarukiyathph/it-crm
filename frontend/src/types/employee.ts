export const employeeStatuses = ["Active", "Inactive"] as const;
export type EmployeeStatus = (typeof employeeStatuses)[number];

export const employeeDepartments = [
  "Technical Support",
  "Field Services",
  "Sales",
  "Inventory & Dispatch",
  "Billing & Accounts",
  "Administration",
] as const;
export type EmployeeDepartment = (typeof employeeDepartments)[number];

export interface Employee {
  id: string;
  name: string;
  role: string;
  department: EmployeeDepartment;
  phone: string;
  email: string;
  joiningDate: string;
  status: EmployeeStatus;
  createdAt: string;
  updatedAt: string;
}

export type EmployeeInput = Omit<Employee, "id" | "createdAt" | "updatedAt">;

export interface EmployeeFilters {
  query?: string;
  department?: EmployeeDepartment | "";
  status?: EmployeeStatus | "";
}

export interface EmployeeService {
  list(filters?: EmployeeFilters): Promise<Employee[]>;
  getById(id: string): Promise<Employee>;
  create(input: EmployeeInput): Promise<Employee>;
  update(id: string, input: EmployeeInput): Promise<Employee>;
  remove(id: string): Promise<void>;
}
