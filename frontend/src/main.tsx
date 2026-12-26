import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import { modules } from "./config/navigation";
import Dashboard from "./pages/Dashboard";
import Customers from "./pages/Customers";
import CustomerProfile from "./pages/CustomerProfile";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Inventory from "./pages/Inventory";
import InventoryDetails from "./pages/InventoryDetails";
import Suppliers from "./pages/Suppliers";
import SupplierProfile from "./pages/SupplierProfile";
import Purchases from "./pages/Purchases";
import PurchaseDetails from "./pages/PurchaseDetails";
import Quotations from "./pages/Quotations";
import QuotationDetails from "./pages/QuotationDetails";
import Sales from "./pages/Sales";
import SaleDetails from "./pages/SaleDetails";
import Invoices from "./pages/Invoices";
import InvoiceDetails from "./pages/InvoiceDetails";
import Payments from "./pages/Payments";
import PaymentDetails from "./pages/PaymentDetails";
import Services from "./pages/Services";
import ServiceRequestDetails from "./pages/ServiceRequestDetails";
import Amc from "./pages/Amc";
import AmcDetails from "./pages/AmcDetails";
import WarrantyPage from "./pages/Warranty";
import WarrantyDetails from "./pages/WarrantyDetails";
import Employees from "./pages/Employees";
import EmployeeProfile from "./pages/EmployeeProfile";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import ComingSoon from "./pages/ComingSoon";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<CustomerProfile />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetails />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/inventory/:productId" element={<InventoryDetails />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/suppliers/:id" element={<SupplierProfile />} />
          <Route path="/purchases" element={<Purchases />} />
          <Route path="/purchases/:id" element={<PurchaseDetails />} />
          <Route path="/quotations" element={<Quotations />} />
          <Route path="/quotations/:id" element={<QuotationDetails />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/sales/:id" element={<SaleDetails />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/:id" element={<InvoiceDetails />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/payments/:id" element={<PaymentDetails />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:id" element={<ServiceRequestDetails />} />
          <Route path="/amc" element={<Amc />} />
          <Route path="/amc/:id" element={<AmcDetails />} />
          <Route path="/warranty" element={<WarrantyPage />} />
          <Route path="/warranty/:id" element={<WarrantyDetails />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/employees/:id" element={<EmployeeProfile />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          {modules
            .filter(
              (m) =>
                m.path !== "/customers" &&
                m.path !== "/products" &&
                m.path !== "/inventory" &&
                m.path !== "/suppliers" &&
                m.path !== "/purchases" &&
                m.path !== "/quotations" &&
                m.path !== "/sales" &&
                m.path !== "/invoices" &&
                m.path !== "/payments" &&
                m.path !== "/services" &&
                m.path !== "/amc" &&
                m.path !== "/warranty" &&
                m.path !== "/employees" &&
                m.path !== "/reports" &&
                m.path !== "/settings",
            )
            .map((m) => (
              <Route key={m.path} path={m.path} element={<ComingSoon title={m.label} />} />
            ))}
          <Route path="*" element={<ComingSoon title="Page not found" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
