import type { Supplier, SupplierInput } from "../../types";
import { Modal } from "../ui";
import SupplierForm from "./SupplierForm";

function toSupplierInput(supplier: Supplier): SupplierInput {
  return {
    companyName: supplier.companyName,
    contactPerson: supplier.contactPerson,
    phone: supplier.phone,
    email: supplier.email,
    address: supplier.address,
    gstNumber: supplier.gstNumber,
    status: supplier.status,
  };
}

export default function SupplierFormModal({
  supplier,
  onSave,
  onClose,
}: {
  supplier?: Supplier;
  onSave: (values: SupplierInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(supplier);
  return (
    <Modal
      title={isEditing ? `Edit supplier — ${supplier!.id}` : "Add supplier"}
      size="lg"
      hideFooter
      onClose={onClose}
    >
      <SupplierForm
        initialValues={supplier ? toSupplierInput(supplier) : undefined}
        submitLabel={isEditing ? "Save changes" : "Add supplier"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
