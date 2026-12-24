import type { Customer, CustomerInput } from "../../types";
import { Modal } from "../ui";
import CustomerForm from "./CustomerForm";

function toCustomerInput(customer: Customer): CustomerInput {
  return {
    name: customer.name,
    type: customer.type,
    companyName: customer.companyName,
    contactPerson: customer.contactPerson,
    phone: customer.phone,
    email: customer.email,
    address: customer.address,
    gstNumber: customer.gstNumber,
    status: customer.status,
  };
}

export default function CustomerFormModal({
  customer,
  onSave,
  onClose,
}: {
  customer?: Customer;
  onSave: (values: CustomerInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(customer);
  return (
    <Modal
      title={isEditing ? `Edit customer — ${customer!.id}` : "Add customer"}
      size="lg"
      hideFooter
      onClose={onClose}
    >
      <CustomerForm
        initialValues={customer ? toCustomerInput(customer) : undefined}
        submitLabel={isEditing ? "Save changes" : "Add customer"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
