import type { Employee, EmployeeInput } from "../../types";
import { Modal } from "../ui";
import EmployeeForm from "./EmployeeForm";

function toEmployeeInput(employee: Employee): EmployeeInput {
  return {
    name: employee.name,
    role: employee.role,
    department: employee.department,
    phone: employee.phone,
    email: employee.email,
    joiningDate: employee.joiningDate,
    status: employee.status,
  };
}

export default function EmployeeFormModal({
  employee,
  onSave,
  onClose,
}: {
  employee?: Employee;
  onSave: (values: EmployeeInput) => Promise<void>;
  onClose: () => void;
}) {
  const isEditing = Boolean(employee);
  return (
    <Modal
      title={isEditing ? `Edit employee — ${employee!.id}` : "Add employee"}
      size="lg"
      hideFooter
      onClose={onClose}
    >
      <EmployeeForm
        initialValues={employee ? toEmployeeInput(employee) : undefined}
        submitLabel={isEditing ? "Save changes" : "Add employee"}
        onSubmit={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}
