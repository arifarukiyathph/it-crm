import type { Product, Purchase, PurchaseInput, Supplier } from "../../types";
import { Modal } from "../ui";
import PurchaseForm from "./PurchaseForm";
import type { PurchaseFormValues } from "./validation";

function toFormValues(purchase: Purchase): PurchaseFormValues {
  return {
    supplierId: purchase.supplierId,
    date: purchase.date,
    status: purchase.status,
    items: purchase.items.map((item, idx) => ({
      key: `line-${idx + 1}`,
      productId: item.productId,
      quantity: String(item.quantity),
      purchasePrice: String(item.purchasePrice),
      gstPercent: String(item.gstPercent),
    })),
  };
}

export default function PurchaseFormModal({
  purchase,
  suppliers,
  products,
  onSave,
  onClose,
}: {
  purchase?: Purchase;
  suppliers: Supplier[];
  products: Product[];
  onSave: (input: PurchaseInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(purchase);
  return (
    <Modal
      title={isEditing ? `Edit purchase — ${purchase!.id}` : "Add purchase"}
      size="lg"
      hideFooter
      onClose={onClose}
    >
      <PurchaseForm
        suppliers={suppliers}
        products={products}
        initialValues={purchase ? toFormValues(purchase) : undefined}
        submitLabel={isEditing ? "Save changes" : "Create purchase"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
