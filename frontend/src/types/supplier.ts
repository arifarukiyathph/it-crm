export const supplierStatuses = ["Active", "Inactive"] as const;
export type SupplierStatus = (typeof supplierStatuses)[number];

export interface Supplier {
  id: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstNumber: string;
  status: SupplierStatus;
  createdAt: string;
  updatedAt: string;
}

export type SupplierInput = Omit<Supplier, "id" | "createdAt" | "updatedAt">;

export interface SupplierFilters {
  query?: string;
  status?: SupplierStatus | "";
  gst?: "" | "registered" | "unregistered";
}

export interface SupplierService {
  list(filters?: SupplierFilters): Promise<Supplier[]>;
  getById(id: string): Promise<Supplier>;
  create(input: SupplierInput): Promise<Supplier>;
  update(id: string, input: SupplierInput): Promise<Supplier>;
  remove(id: string): Promise<void>;
}
