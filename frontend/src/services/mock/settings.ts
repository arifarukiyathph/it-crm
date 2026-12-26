import type { BusinessSettings, BusinessSettingsInput, SettingsService } from "../../types";

const STORAGE_KEY = "it_crm_mock_settings_v1";

const DEFAULT_SETTINGS: BusinessSettings = {
  businessName: "",
  address: "",
  phone: "",
  email: "",
  gstNumber: "",
  invoicePrefix: "INV-",
  defaultLowStockLevel: 5,
  updatedAt: "",
};

const INVOICE_PREFIX_REGEX = /^[A-Za-z0-9\-/_]{1,20}$/;

function loadInitialSettings(): BusinessSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BusinessSettings>;
      if (parsed && typeof parsed === "object") {
        const prefix =
          typeof parsed.invoicePrefix === "string" && INVOICE_PREFIX_REGEX.test(parsed.invoicePrefix.trim())
            ? parsed.invoicePrefix.trim()
            : DEFAULT_SETTINGS.invoicePrefix;
        const lowStock = Number(parsed.defaultLowStockLevel);
        return {
          businessName: typeof parsed.businessName === "string" ? parsed.businessName : "",
          address: typeof parsed.address === "string" ? parsed.address : "",
          phone: typeof parsed.phone === "string" ? parsed.phone : "",
          email: typeof parsed.email === "string" ? parsed.email : "",
          gstNumber: typeof parsed.gstNumber === "string" ? parsed.gstNumber : "",
          invoicePrefix: prefix,
          defaultLowStockLevel:
            Number.isFinite(lowStock) && lowStock >= 0 && lowStock <= 100000
              ? Math.trunc(lowStock)
              : DEFAULT_SETTINGS.defaultLowStockLevel,
          updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
        };
      }
    }
  } catch {
    // Fall back to blank default settings if storage is unavailable or corrupt.
  }
  return { ...DEFAULT_SETTINGS };
}

let store: BusinessSettings = loadInitialSettings();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota/privacy-mode errors in mock mode.
  }
}

export const mockSettingsService: SettingsService = {
  async get() {
    return structuredClone(store);
  },

  async update(input: BusinessSettingsInput) {
    const invoicePrefix = input.invoicePrefix.trim();
    if (!INVOICE_PREFIX_REGEX.test(invoicePrefix)) {
      throw new Error(
        "Invoice number prefix must be 1 to 20 characters using only letters, numbers, -, /, or _.",
      );
    }

    const lowStock = Number(input.defaultLowStockLevel);
    if (!Number.isInteger(lowStock) || lowStock < 0 || lowStock > 100000) {
      throw new Error("Default low stock level must be a whole number between 0 and 100000.");
    }

    store = {
      businessName: input.businessName.trim(),
      address: input.address.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      gstNumber: input.gstNumber.trim().toUpperCase(),
      invoicePrefix,
      defaultLowStockLevel: lowStock,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    persist();
    return structuredClone(store);
  },
};
