import { useState, type FormEvent } from "react";
import { claimStatuses, type ClaimStatus, type Warranty, type WarrantyClaimInput } from "../../types";
import { Modal, fieldClass } from "../ui";
import { WarrantyStatusBadge } from "./WarrantyBadges";

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export default function ClaimFormModal({
  warranty,
  onSave,
  onClose,
}: {
  warranty: Warranty;
  onSave: (input: WarrantyClaimInput) => Promise<void>;
  onClose: () => void;
}) {
  const [date, setDate] = useState(todayIso);
  const [issue, setIssue] = useState("");
  const [status, setStatus] = useState<ClaimStatus>("Open");
  const [errors, setErrors] = useState<{ date?: string; issue?: string }>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const nextErrors: { date?: string; issue?: string } = {};
    if (!date.trim() || !DATE_REGEX.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) {
      nextErrors.date = "Select a valid claim date.";
    }
    const trimmedIssue = issue.trim();
    if (!trimmedIssue) {
      nextErrors.issue = "Issue description is required.";
    } else if (trimmedIssue.length < 5) {
      nextErrors.issue = "Describe the issue (at least 5 characters).";
    } else if (trimmedIssue.length > 400) {
      nextErrors.issue = "Issue description must be 400 characters or fewer.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSave({ date: date.trim(), issue: trimmedIssue, status });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not record claim.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Record claim — ${warranty.id}`} size="lg" hideFooter onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
          <div>
            <p className="font-medium text-ink">{warranty.productName}</p>
            <p className="text-xs text-slate-500 tabular-nums">
              {warranty.customerName} · {warranty.saleId} · Valid {warranty.startDate} to {warranty.endDate}
            </p>
          </div>
          <WarrantyStatusBadge status={warranty.status} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="claim-date" className="mb-1 block text-sm font-medium text-ink">
              Claim date <span className="text-red-600">*</span>
            </label>
            <input
              id="claim-date"
              type="date"
              className={`${fieldClass} w-full tabular-nums ${errors.date ? "border-red-500" : ""}`}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              aria-invalid={Boolean(errors.date)}
            />
            {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
          </div>

          <div>
            <label htmlFor="claim-status" className="mb-1 block text-sm font-medium text-ink">
              Claim status <span className="text-red-600">*</span>
            </label>
            <select
              id="claim-status"
              className={`${fieldClass} w-full`}
              value={status}
              onChange={(e) => setStatus(e.target.value as ClaimStatus)}
            >
              {claimStatuses.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="claim-issue" className="mb-1 block text-sm font-medium text-ink">
              Issue description <span className="text-red-600">*</span>
            </label>
            <textarea
              id="claim-issue"
              rows={3}
              maxLength={400}
              className={`${fieldClass} w-full ${errors.issue ? "border-red-500" : ""}`}
              placeholder="Describe the hardware defect or warranty issue…"
              value={issue}
              onChange={(e) => {
                setIssue(e.target.value);
                setErrors((prev) => ({ ...prev, issue: undefined }));
              }}
              aria-invalid={Boolean(errors.issue)}
            />
            {errors.issue && <p className="mt-1 text-xs text-red-600">{errors.issue}</p>}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:opacity-60"
            disabled={submitting}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
            disabled={submitting}
          >
            {submitting ? "Saving…" : "Record claim"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
