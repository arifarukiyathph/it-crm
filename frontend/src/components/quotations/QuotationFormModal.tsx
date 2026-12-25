import type { Customer, Product, Quotation, QuotationInput } from "../../types";
import { Modal } from "../ui";
import QuotationForm from "./QuotationForm";
import type { QuotationFormValues } from "./validation";

function toFormValues(quotation: Quotation): QuotationFormValues {
  return {
    customerId: quotation.customerId,
    date: quotation.date,
    validUntil: quotation.validUntil,
    discount: String(quotation.discount),
    status: quotation.status,
    items: quotation.items.map((item, idx) => ({
      key: `line-${idx + 1}`,
      productId: item.productId,
      quantity: String(item.quantity),
      sellingPrice: String(item.sellingPrice),
    })),
  };
}

export default function QuotationFormModal({
  quotation,
  customers,
  products,
  onSave,
  onClose,
}: {
  quotation?: Quotation;
  customers: Customer[];
  products: Product[];
  onSave: (input: QuotationInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(quotation);
  return (
    <Modal
      title={isEditing ? `Edit quotation — ${quotation!.id}` : "Add quotation"}
      size="lg"
      hideFooter
      onClose={onClose}
    >
      <QuotationForm
        customers={customers}
        products={products}
        initialValues={quotation ? toFormValues(quotation) : undefined}
        submitLabel={isEditing ? "Save changes" : "Create quotation"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
