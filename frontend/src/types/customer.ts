export const customerTypes = ["Individual", "SMB", "Enterprise", "Government"] as const;
export type CustomerType = (typeof customerTypes)[number];

export const customerStatuses = ["Active", "Inactive"] as const;
export type CustomerStatus = (typeof customerStatuses)[number];

export interface Customer {
  id: string;
  name: string;
  type: CustomerType;
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstNumber: string;
  status: CustomerStatus;
  createdAt: string;
  updatedAt: string;
}

export type CustomerInput = Omit<Customer, "id" | "createdAt" | "updatedAt">;

export interface CustomerFilters {
  query?: string;
  type?: CustomerType | "";
  status?: CustomerStatus | "";
  gst?: "" | "registered" | "unregistered";
}

export interface CustomerService {
  list(filters?: CustomerFilters): Promise<Customer[]>;
  getById(id: string): Promise<Customer>;
  create(input: CustomerInput): Promise<Customer>;
  update(id: string, input: CustomerInput): Promise<Customer>;
  remove(id: string): Promise<void>;
}
