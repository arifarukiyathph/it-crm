export interface BusinessSettings {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  gstNumber: string;
  invoicePrefix: string;
  defaultLowStockLevel: number;
  updatedAt: string;
}

export type BusinessSettingsInput = Omit<BusinessSettings, "updatedAt">;

export interface SettingsService {
  get(): Promise<BusinessSettings>;
  update(input: BusinessSettingsInput): Promise<BusinessSettings>;
}
