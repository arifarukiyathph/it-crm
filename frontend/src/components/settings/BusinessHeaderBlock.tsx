import type { BusinessSettings } from "../../types";

export function BusinessHeaderBlock({ settings }: { settings?: BusinessSettings }) {
  if (!settings) return null;
  const hasDetails = Boolean(
    settings.businessName || settings.address || settings.phone || settings.email || settings.gstNumber,
  );
  if (!hasDetails) return null;

  return (
    <div className="space-y-0.5 text-sm text-slate-600">
      {settings.businessName && (
        <p className="text-base font-semibold text-ink">{settings.businessName}</p>
      )}
      {settings.address && (
        <p className="whitespace-pre-line text-xs text-slate-600">{settings.address}</p>
      )}
      {(settings.phone || settings.email) && (
        <p className="text-xs text-slate-600">
          {settings.phone}
          {settings.phone && settings.email ? " · " : ""}
          {settings.email}
        </p>
      )}
      {settings.gstNumber && (
        <p className="font-mono text-xs text-slate-600">GSTIN: {settings.gstNumber}</p>
      )}
    </div>
  );
}
