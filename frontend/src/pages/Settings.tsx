import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BusinessHeaderBlock } from "../components/settings/BusinessHeaderBlock";
import {
  validateSettingsField,
  validateSettingsForm,
  type SettingsField,
  type SettingsFormValues,
  type SettingsValidationErrors,
} from "../components/settings/validation";
import { Card, fieldClass } from "../components/ui";
import { settingsService } from "../services";
import type { BusinessSettings } from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

function toFormValues(settings: BusinessSettings): SettingsFormValues {
  return {
    businessName: settings.businessName,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    gstNumber: settings.gstNumber,
    invoicePrefix: settings.invoicePrefix,
    defaultLowStockLevel: String(settings.defaultLowStockLevel),
  };
}

export default function Settings() {
  const [values, setValues] = useState<SettingsFormValues>({
    businessName: "",
    address: "",
    phone: "",
    email: "",
    gstNumber: "",
    invoicePrefix: "INV-",
    defaultLowStockLevel: "5",
  });
  const [lastUpdated, setLastUpdated] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [errors, setErrors] = useState<SettingsValidationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<SettingsField, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await settingsService.get();
      setValues(toFormValues(data));
      setLastUpdated(data.updatedAt);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateField = (field: SettingsField, rawValue: string) => {
    const nextValues = { ...values, [field]: rawValue };
    setValues(nextValues);
    setSaveError("");
    setNotice("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateSettingsField(field, nextValues) || undefined,
      }));
    }
  };

  const handleBlur = (field: SettingsField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateSettingsField(field, values) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaveError("");
    setNotice("");

    const validationErrors = validateSettingsForm(values);
    setErrors(validationErrors);
    setTouched({
      businessName: true,
      address: true,
      phone: true,
      email: true,
      gstNumber: true,
      invoicePrefix: true,
      defaultLowStockLevel: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as SettingsField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSaving(true);
    try {
      const saved = await settingsService.update({
        businessName: values.businessName,
        address: values.address,
        phone: values.phone,
        email: values.email,
        gstNumber: values.gstNumber,
        invoicePrefix: values.invoicePrefix,
        defaultLowStockLevel: Number(values.defaultLowStockLevel),
      });
      setValues(toFormValues(saved));
      setLastUpdated(saved.updatedAt);
      setErrors({});
      setTouched({});
      setNotice("Settings saved successfully. New prefix and low stock defaults apply to new records only.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass = (field: SettingsField) =>
    `${fieldClass} w-full ${errors[field] ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""}`;

  const previewSettings: BusinessSettings = {
    businessName: values.businessName.trim(),
    address: values.address.trim(),
    phone: values.phone.trim(),
    email: values.email.trim(),
    gstNumber: values.gstNumber.trim().toUpperCase(),
    invoicePrefix: values.invoicePrefix.trim() || "INV-",
    defaultLowStockLevel: Number(values.defaultLowStockLevel) || 0,
    updatedAt: lastUpdated,
  };

  const hasBusinessPreview = Boolean(
    previewSettings.businessName ||
      previewSettings.address ||
      previewSettings.phone ||
      previewSettings.email ||
      previewSettings.gstNumber,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Stored locally in this browser · Configure business details for printed documents and defaults for new records"
              : "Configure business details for printed documents and defaults for new records"}
          </p>
        </div>
        {lastUpdated && (
          <p className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500">
            Last saved: <span className="font-medium tabular-nums text-ink">{lastUpdated}</span>
          </p>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          <span>{notice}</span>
          <button
            type="button"
            className="text-xs font-medium underline opacity-80 hover:opacity-100"
            onClick={() => setNotice("")}
          >
            Dismiss
          </button>
        </div>
      )}

      {saveError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {saveError}
        </div>
      )}

      {loadError ? (
        <Card>
          <p role="alert" className="text-sm text-red-700">
            Could not load settings: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void loadSettings()}>
              Retry
            </button>
          </p>
        </Card>
      ) : loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading settings…</p>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Card title="Business details">
                <p className="mb-4 text-xs text-slate-500">
                  These details appear on printed quotations and invoices. Leave blank if you do not want a field printed.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="set-business-name" className="mb-1 block text-sm font-medium text-ink">
                      Business name
                    </label>
                    <input
                      id="set-business-name"
                      name="businessName"
                      type="text"
                      maxLength={120}
                      className={inputClass("businessName")}
                      placeholder="Enter your business name"
                      value={values.businessName}
                      onChange={(e) => updateField("businessName", e.target.value)}
                      onBlur={() => handleBlur("businessName")}
                      aria-invalid={Boolean(errors.businessName)}
                    />
                    {errors.businessName && <p className="mt-1 text-xs text-red-600">{errors.businessName}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="set-address" className="mb-1 block text-sm font-medium text-ink">
                      Business address
                    </label>
                    <textarea
                      id="set-address"
                      name="address"
                      rows={3}
                      maxLength={300}
                      className={inputClass("address")}
                      placeholder="Street, city, state, PIN code"
                      value={values.address}
                      onChange={(e) => updateField("address", e.target.value)}
                      onBlur={() => handleBlur("address")}
                      aria-invalid={Boolean(errors.address)}
                    />
                    {errors.address && <p className="mt-1 text-xs text-red-600">{errors.address}</p>}
                  </div>

                  <div>
                    <label htmlFor="set-phone" className="mb-1 block text-sm font-medium text-ink">
                      Phone number
                    </label>
                    <input
                      id="set-phone"
                      name="phone"
                      type="tel"
                      className={inputClass("phone")}
                      placeholder="e.g., +91 98765 43210"
                      value={values.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      onBlur={() => handleBlur("phone")}
                      aria-invalid={Boolean(errors.phone)}
                    />
                    {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
                  </div>

                  <div>
                    <label htmlFor="set-email" className="mb-1 block text-sm font-medium text-ink">
                      Email address
                    </label>
                    <input
                      id="set-email"
                      name="email"
                      type="email"
                      maxLength={150}
                      className={inputClass("email")}
                      placeholder="e.g., billing@yourdomain.com"
                      value={values.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      onBlur={() => handleBlur("email")}
                      aria-invalid={Boolean(errors.email)}
                    />
                    {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="set-gst" className="mb-1 block text-sm font-medium text-ink">
                      GST number (GSTIN)
                    </label>
                    <input
                      id="set-gst"
                      name="gstNumber"
                      type="text"
                      maxLength={15}
                      className={`${inputClass("gstNumber")} font-mono uppercase`}
                      placeholder="15-character GSTIN (optional)"
                      value={values.gstNumber}
                      onChange={(e) => updateField("gstNumber", e.target.value.toUpperCase())}
                      onBlur={() => handleBlur("gstNumber")}
                      aria-invalid={Boolean(errors.gstNumber)}
                    />
                    {errors.gstNumber && <p className="mt-1 text-xs text-red-600">{errors.gstNumber}</p>}
                  </div>
                </div>
              </Card>

              <Card title="Document & inventory defaults">
                <p className="mb-4 text-xs text-slate-500">
                  Changes here apply <span className="font-medium text-ink">only to newly created records</span>. Existing invoices and existing products keep their original values.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="set-invoice-prefix" className="mb-1 block text-sm font-medium text-ink">
                      Invoice number prefix <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="set-invoice-prefix"
                      name="invoicePrefix"
                      type="text"
                      maxLength={20}
                      className={`${inputClass("invoicePrefix")} font-mono`}
                      placeholder="INV-"
                      value={values.invoicePrefix}
                      onChange={(e) => updateField("invoicePrefix", e.target.value)}
                      onBlur={() => handleBlur("invoicePrefix")}
                      aria-invalid={Boolean(errors.invoicePrefix)}
                    />
                    {errors.invoicePrefix ? (
                      <p className="mt-1 text-xs text-red-600">{errors.invoicePrefix}</p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">
                        Example for next new invoice:{" "}
                        <span className="font-mono font-medium text-ink">
                          {values.invoicePrefix.trim() || "INV-"}1001
                        </span>
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="set-low-stock" className="mb-1 block text-sm font-medium text-ink">
                      Default low stock level <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="set-low-stock"
                      name="defaultLowStockLevel"
                      type="number"
                      min="0"
                      max="100000"
                      step="1"
                      className={`${inputClass("defaultLowStockLevel")} tabular-nums`}
                      value={values.defaultLowStockLevel}
                      onChange={(e) => updateField("defaultLowStockLevel", e.target.value)}
                      onBlur={() => handleBlur("defaultLowStockLevel")}
                      aria-invalid={Boolean(errors.defaultLowStockLevel)}
                    />
                    {errors.defaultLowStockLevel ? (
                      <p className="mt-1 text-xs text-red-600">{errors.defaultLowStockLevel}</p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">
                        Applied as the initial reorder level for newly added products only.
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save settings"}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <Card title="Print header preview">
                <p className="mb-3 text-xs text-slate-500">
                  Preview of how your business details appear at the top of printed quotations and invoices.
                </p>
                <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-4">
                  {hasBusinessPreview ? (
                    <BusinessHeaderBlock settings={previewSettings} />
                  ) : (
                    <p className="text-xs italic text-slate-500">
                      No business details entered yet. Printed documents will omit the business header until you save details here.
                    </p>
                  )}
                  <p className="mt-3 border-t border-slate-200 pt-2 text-xs font-medium text-slate-500">
                    Tax Invoice / Quotation
                  </p>
                </div>
              </Card>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
