import type { Customer, Product, Quotation, Sale, SaleInput } from "../../types";
import { Modal } from "../ui";
import SaleForm from "./SaleForm";
import type { SaleFormValues } from "./validation";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function fromSale(sale: Sale): SaleFormValues {
  return {
    customerId: sale.customerId,
    sourceQuotationId: sale.sourceQuotationId,
    date: sale.date,
    discount: String(sale.discount),
    status: sale.status,
    items: sale.items.map((item, idx) => ({
      key: `line-${idx + 1}`,
      productId: item.productId,
      quantity: String(item.quantity),
      sellingPrice: String(item.sellingPrice),
    })),
  };
}

function fromQuotation(qt: Quotation): SaleFormValues {
  return {
    customerId: qt.customerId,
    sourceQuotationId: qt.id,
    date: todayIso(),
    discount: String(qt.discount),
    status: "Pending",
    items: qt.items.map((item, idx) => ({
      key: `line-${idx + 1}`,
      productId: item.productId,
      quantity: String(item.quantity),
      sellingPrice: String(item.sellingPrice),
    })),
  };
}

export default function SaleFormModal({
  sale,
  sourceQuotation,
  customers,
  products,
  stockByProductId,
  onSave,
  onClose,
}: {
  sale?: Sale;
  sourceQuotation?: Quotation;
  customers: Customer[];
  products: Product[];
  stockByProductId: Map<string, number>;
  onSave: (input: SaleInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(sale);
  const title = isEditing
    ? `Edit sale — ${sale!.id}`
    : sourceQuotation
      ? `Create sale from ${sourceQuotation.id}`
      : "Add sale";

  return (
    <Modal title={title} size="lg" hideFooter onClose={onClose}>
      <SaleForm
        customers={customers}
        products={products}
        stockByProductId={stockByProductId}
        initialValues={sale ? fromSale(sale) : sourceQuotation ? fromQuotation(sourceQuotation) : undefined}
        submitLabel={isEditing ? "Save changes" : "Create sale"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
