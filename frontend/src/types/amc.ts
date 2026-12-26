export const amcStatuses = ["Upcoming", "Active", "Expiring soon", "Expired", "Cancelled"] as const;
export type AmcStatus = (typeof amcStatuses)[number];

export interface AmcRecord {
  id: string;
  customerId: string;
  productIds: string[];
  startDate: string;
  endDate: string;
  amount: number;
  visitsIncluded: number;
  notes: string;
  cancelled: boolean;
  renewedFromId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AmcCoveredProduct {
  productId: string;
  productName: string;
  productCode: string;
  productExists: boolean;
}

export interface AmcContract extends AmcRecord {
  customerName: string;
  customerExists: boolean;
  coveredProducts: AmcCoveredProduct[];
  status: AmcStatus;
  daysRemaining: number | null;
}

export interface AmcInput {
  customerId: string;
  productIds: string[];
  startDate: string;
  endDate: string;
  amount: number;
  visitsIncluded: number;
  notes: string;
  cancelled: boolean;
}

export interface AmcRenewInput {
  startDate: string;
  endDate: string;
  amount: number;
  visitsIncluded: number;
  notes: string;
}

export interface AmcFilters {
  query?: string;
  customerId?: string;
  status?: AmcStatus | "";
}

export interface AmcSummary {
  total: number;
  upcoming: number;
  active: number;
  expiringSoon: number;
  expired: number;
  cancelled: number;
}

export interface AmcService {
  list(filters?: AmcFilters): Promise<AmcContract[]>;
  getById(id: string): Promise<AmcContract>;
  getSummary(): Promise<AmcSummary>;
  create(input: AmcInput): Promise<AmcContract>;
  update(id: string, input: AmcInput): Promise<AmcContract>;
  renew(id: string, input: AmcRenewInput): Promise<AmcContract>;
  remove(id: string): Promise<void>;
}
