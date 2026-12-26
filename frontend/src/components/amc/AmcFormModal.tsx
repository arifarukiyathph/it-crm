import type { AmcContract, AmcInput, AmcRenewInput, Customer, Product } from "../../types";
import { Modal } from "../ui";
import AmcForm, { addDaysIso, oneYearEndIso } from "./AmcForm";
import { toAmcInput, toAmcRenewInput, type AmcFormValues } from "./validation";

function localTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function toEditValues(contract: AmcContract): AmcFormValues {
  return {
    customerId: contract.customerId,
    productIds: [...contract.productIds],
    startDate: contract.startDate,
    endDate: contract.endDate,
    amount: String(contract.amount),
    visitsIncluded: String(contract.visitsIncluded),
    notes: contract.notes,
    cancelled: contract.cancelled,
  };
}

function toRenewValues(contract: AmcContract): AmcFormValues {
  const today = localTodayIso();
  const suggestedStart =
    contract.cancelled || contract.endDate < today ? today : addDaysIso(contract.endDate, 1);
  return {
    customerId: contract.customerId,
    productIds: [...contract.productIds],
    startDate: suggestedStart,
    endDate: oneYearEndIso(suggestedStart),
    amount: String(contract.amount),
    visitsIncluded: String(contract.visitsIncluded),
    notes: `Renewed from ${contract.id}`,
    cancelled: false,
  };
}

export default function AmcFormModal({
  mode,
  contract,
  customers,
  products,
  onSave,
  onRenew,
  onClose,
}: {
  mode: "create" | "edit" | "renew";
  contract?: AmcContract;
  customers: Customer[];
  products: Product[];
  onSave?: (input: AmcInput) => Promise<void>;
  onRenew?: (input: AmcRenewInput) => Promise<void>;
  onClose: () => void;
}) {
  const title =
    mode === "edit"
      ? `Edit AMC contract — ${contract!.id}`
      : mode === "renew"
        ? `Renew AMC contract — ${contract!.id}`
        : "Add AMC contract";

  const submitLabel =
    mode === "edit" ? "Save changes" : mode === "renew" ? "Renew contract" : "Add contract";

  const initialValues =
    mode === "edit" && contract
      ? toEditValues(contract)
      : mode === "renew" && contract
        ? toRenewValues(contract)
        : undefined;

  return (
    <Modal title={title} size="lg" hideFooter onClose={onClose}>
      <AmcForm
        mode={mode}
        customers={customers}
        products={products}
        initialValues={initialValues}
        submitLabel={submitLabel}
        onSubmit={async (values) => {
          if (mode === "renew" && onRenew) {
            await onRenew(toAmcRenewInput(values));
          } else if (onSave) {
            await onSave(toAmcInput(values));
          }
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}
