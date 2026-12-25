import type { Product, ProductInput } from "../../types";
import { Modal } from "../ui";
import ProductForm from "./ProductForm";
import type { ProductFormValues } from "./validation";

function toFormValues(product: Product): ProductFormValues {
  return {
    name: product.name,
    code: product.code,
    category: product.category,
    brand: product.brand,
    purchasePrice: String(product.purchasePrice),
    sellingPrice: String(product.sellingPrice),
    gstPercent: String(product.gstPercent),
    warrantyMonths: String(product.warrantyMonths),
    status: product.status,
  };
}

export default function ProductFormModal({
  product,
  onSave,
  onClose,
}: {
  product?: Product;
  onSave: (values: ProductInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(product);
  return (
    <Modal
      title={isEditing ? `Edit product — ${product!.id}` : "Add product"}
      size="lg"
      hideFooter
      onClose={onClose}
    >
      <ProductForm
        initialValues={product ? toFormValues(product) : undefined}
        submitLabel={isEditing ? "Save changes" : "Add product"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
