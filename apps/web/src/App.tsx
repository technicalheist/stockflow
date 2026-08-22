import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./lib/auth";
import AppLayout from "./components/AppLayout";
import ScrollToTop from "./components/ScrollToTop";
import { LoadingState } from "@stockflow/ui";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import NewSale from "./pages/sales/NewSale";
import Invoices from "./pages/sales/Invoices";
import InvoiceDetail from "./pages/sales/InvoiceDetail";
import SalesReturns from "./pages/returns/SalesReturns";
import NewSalesReturn from "./pages/returns/NewSalesReturn";
import PurchaseReturns from "./pages/returns/PurchaseReturns";
import NewPurchaseReturn from "./pages/returns/NewPurchaseReturn";
import NewPurchase from "./pages/purchases/NewPurchase";
import Purchases from "./pages/purchases/Purchases";
import PurchaseDetail from "./pages/purchases/PurchaseDetail";
import Products from "./pages/products/Products";
import ProductForm from "./pages/products/ProductForm";
import Inventory from "./pages/inventory/Inventory";
import Movements from "./pages/inventory/Movements";
import Transfers from "./pages/inventory/Transfers";
import Customers from "./pages/contacts/Customers";
import CustomerDetail from "./pages/contacts/CustomerDetail";
import Suppliers from "./pages/contacts/Suppliers";
import SupplierDetail from "./pages/contacts/SupplierDetail";
import Reports from "./pages/Reports";
import Audit from "./pages/Audit";
import Users from "./pages/Users";
import MasterData from "./pages/MasterData";
import Settings from "./pages/Settings";
import Notes from "./pages/Notes";
import Docs from "./pages/Docs";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Checking session…" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export const router = createBrowserRouter([
  {
    element: (
      <>
        <ScrollToTop />
        <Outlet />
      </>
    ),
    children: [
      { path: "/login", element: <Login /> },
      { path: "/register", element: <Register /> },
      {
        element: (
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        ),
        children: [
          { index: true, element: <Dashboard /> },
          { path: "sales/new", element: <NewSale /> },
          { path: "invoices", element: <Invoices /> },
          { path: "invoices/:id", element: <InvoiceDetail /> },
          { path: "returns/sales", element: <SalesReturns /> },
          { path: "returns/sales/new", element: <NewSalesReturn /> },
          { path: "returns/purchases", element: <PurchaseReturns /> },
          { path: "returns/purchases/new", element: <NewPurchaseReturn /> },
          { path: "purchases/new", element: <NewPurchase /> },
          { path: "purchases", element: <Purchases /> },
          { path: "purchases/:id", element: <PurchaseDetail /> },
          { path: "products", element: <Products /> },
          { path: "products/new", element: <ProductForm /> },
          { path: "products/:id/edit", element: <ProductForm /> },
          { path: "inventory", element: <Inventory /> },
          { path: "inventory/movements", element: <Movements /> },
          { path: "inventory/transfers", element: <Transfers /> },
          { path: "customers", element: <Customers /> },
          { path: "customers/:id", element: <CustomerDetail /> },
          { path: "suppliers", element: <Suppliers /> },
          { path: "suppliers/:id", element: <SupplierDetail /> },
          { path: "reports", element: <Reports /> },
          { path: "audit", element: <Audit /> },
          { path: "users", element: <Users /> },
          { path: "settings", element: <Settings /> },
          { path: "settings/master-data", element: <MasterData /> },
          { path: "notes", element: <Notes /> },
          { path: "docs", element: <Docs /> },
          { path: "*", element: <Navigate to="/" replace /> }
        ]
      }
    ]
  }
]);