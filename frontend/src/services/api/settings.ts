import type { BusinessSettings, BusinessSettingsInput, SettingsService } from "../../types";
import { get, put } from "./client";

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET /api/settings
 *   PUT /api/settings
 */
export const apiSettingsService: SettingsService = {
  get: () => get<BusinessSettings>("/settings"),
  update: (input: BusinessSettingsInput) => put<BusinessSettings>("/settings", input),
};
