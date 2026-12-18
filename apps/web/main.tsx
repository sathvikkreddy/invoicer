import { createRoot } from "react-dom/client"
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
  useParams,
  useSearchParams,
} from "react-router"
import "@fontsource-variable/inter"
import "@fontsource-variable/geist-mono"
import "./styles.css"
import { DraftNavigationProvider } from "@/features/workspace/draft-navigation"
import { WorkspaceShell } from "@/features/workspace/workspace-shell"
import { ThemeProvider } from "./components/theme-provider"
import { InvoiceFormScreen } from "@/features/invoices/invoice-form-screen"
import { InvoiceListScreen } from "@/features/invoices/invoice-list-screen"
import { CustomerFormScreen } from "@/features/customers/customer-form-screen"
import { CustomerListScreen } from "@/features/customers/customer-list-screen"
import { SettingsScreen } from "@/features/settings/settings-screen"

import { LegalPage } from "@/features/auth/legal-page"
import { LedgerScreen } from "@/features/ledger/ledger-screen"

function InvoiceRoute() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const duplicateId = id ? undefined : params.get("duplicate") || undefined
  return (
    <InvoiceFormScreen
      key={id ?? `new:${duplicateId ?? ""}`}
      id={id}
      duplicateId={duplicateId}
    />
  )
}

function CustomerRoute() {
  const { id } = useParams()
  return <CustomerFormScreen key={id ?? "new"} id={id} />
}

const router = createBrowserRouter([
  { path: "/privacy", element: <LegalPage page="privacy" /> },
  { path: "/terms", element: <LegalPage page="terms" /> },
  { path: "/", element: <Navigate to="/invoices" replace /> },
  {
    element: (
      <DraftNavigationProvider>
        <WorkspaceShell>
          <Outlet />
        </WorkspaceShell>
      </DraftNavigationProvider>
    ),
    children: [
      { path: "invoices", element: <InvoiceListScreen /> },
      { path: "invoices/new", element: <InvoiceRoute /> },
      { path: "invoices/:id", element: <InvoiceRoute /> },
      { path: "customers", element: <CustomerListScreen /> },
      { path: "customers/new", element: <CustomerRoute /> },
      { path: "customers/:id", element: <CustomerRoute /> },
      { path: "payments", element: <LedgerScreen key="payments" kind="payments" /> },
      { path: "purchases", element: <LedgerScreen key="purchases" kind="purchases" /> },
      { path: "settings", element: <SettingsScreen /> },
    ],
  },
])

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <RouterProvider router={router} />
  </ThemeProvider>
)
