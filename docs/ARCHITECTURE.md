# IT Business CRM: architecture and design plan

## Data flow
Page -> service (interface) -> mock service (now) or API client (later) -> Flask route -> service -> repository -> SQLAlchemy -> MySQL

Components never import from `mocks/`. Only `services/mock/` does.

## Folders
    frontend/src/  components/{ui,layout,charts}  pages/  services/{mock,api}  mocks/  types/  config/
    backend/app/   api/ (routes)  services/ (rules)  repositories/ (queries)  models/ (tables)

## Design plan
- Colours: ink #14213D (sidebar), canvas #F5F7FA, surface white, brand #0F6E8C, plus green, amber, red for status only.
- Type: IBM Plex Sans; tabular figures for money.
- Layout: fixed sidebar grouped by work area (drawer on mobile), KPI strip, charts, work queue table.
- Status is always text plus colour. Currency is INR.

## Module order
1 Dashboard, 2 Customers, 3 Products, 4 Inventory, 5 Suppliers, 6 Purchases, 7 Quotations, 8 Sales,
9 Invoices, 10 Payments, 11 Services, 12 AMC, 13 Warranty, 14 Employees, 15 Reports, 16 Settings.
MySQL and login come after the UI is approved. Do not store real business data before login exists.
