import type { Customer, Employee, ServiceRequest, ServiceRequestInput } from "../../types";
import { Modal } from "../ui";
import ServiceRequestForm from "./ServiceRequestForm";
import type { ServiceRequestFormValues } from "./validation";

function toFormValues(req: ServiceRequest): ServiceRequestFormValues {
  return {
    customerId: req.customerId,
    category: req.category,
    description: req.description,
    priority: req.priority,
    technicianName: req.technicianName,
    date: req.date,
    serviceCharge: String(req.serviceCharge),
    status: req.status,
  };
}

export default function ServiceRequestFormModal({
  request,
  customers,
  activeEmployees,
  onSave,
  onClose,
}: {
  request?: ServiceRequest;
  customers: Customer[];
  activeEmployees: Employee[];
  onSave: (input: ServiceRequestInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(request);
  return (
    <Modal
      title={isEditing ? `Edit service request — ${request!.id}` : "Add service request"}
      size="lg"
      hideFooter
      onClose={onClose}
    >
      <ServiceRequestForm
        customers={customers}
        activeEmployees={activeEmployees}
        initialValues={request ? toFormValues(request) : undefined}
        submitLabel={isEditing ? "Save changes" : "Add request"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
