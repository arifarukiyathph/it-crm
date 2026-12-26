export const categories = ["Installation", "Maintenance", "Troubleshooting", "Repair"] as const;
export type ServiceCategory = (typeof categories)[number];

export const statuses = ["Open", "In progress", "Completed"] as const;
export type ServiceStatus = (typeof statuses)[number];

export const servicePriorities = ["Low", "Medium", "High", "Urgent"] as const;
export type ServicePriority = (typeof servicePriorities)[number];

export interface ServiceRequestRecord {
  id: string;
  customerId: string;
  category: ServiceCategory;
  description: string;
  priority: ServicePriority;
  technicianName: string;
  date: string;
  serviceCharge: number;
  status: ServiceStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceRequest extends ServiceRequestRecord {
  customerName: string;
  customerExists?: boolean;
}

export type ServiceRequestInput = {
  customerId: string;
  category: ServiceCategory;
  description: string;
  priority: ServicePriority;
  technicianName: string;
  date: string;
  serviceCharge: number;
  status: ServiceStatus;
};

export interface ServiceRequestFilters {
  query?: string;
  customerId?: string;
  category?: ServiceCategory | "";
  priority?: ServicePriority | "";
  status?: ServiceStatus | "";
}

export interface ServiceRequestService {
  list(filters?: ServiceRequestFilters): Promise<ServiceRequest[]>;
  getById(id: string): Promise<ServiceRequest>;
  create(input: ServiceRequestInput): Promise<ServiceRequest>;
  update(id: string, input: ServiceRequestInput): Promise<ServiceRequest>;
  remove(id: string): Promise<void>;
}
