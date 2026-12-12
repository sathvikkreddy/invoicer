import { createContext, useContext, useState, type ReactNode } from "react"
import { paginate, usePaginationControls } from "@/components/table-pagination"
import type { Invoice } from "@/lib/invoice"

function useInvoiceListState() {
  const [query, setQuery] = useState("")
  const [filterCustomer, setFilterCustomer] = useState("")
  const controls = usePaginationControls(
    JSON.stringify([query, filterCustomer])
  )
  return { query, setQuery, filterCustomer, setFilterCustomer, controls }
}

const ListContext = createContext<ReturnType<
  typeof useInvoiceListState
> | null>(null)

export function InvoiceListProvider({ children }: { children: ReactNode }) {
  const list = useInvoiceListState()
  return <ListContext.Provider value={list}>{children}</ListContext.Provider>
}

export function useInvoiceList(invoices: Invoice[]) {
  const list = useContext(ListContext)
  if (!list) throw new Error("Invoice list provider is missing.")
  const { query, setQuery, filterCustomer, setFilterCustomer, controls } = list
  const shown = invoices.filter(
    (i) =>
      `${i.invoice_number} ${i.billing.name}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!filterCustomer || i.customer_id === filterCustomer)
  )
  const invoicePagination = paginate(
    shown,
    JSON.stringify([query, filterCustomer]),
    controls
  )
  return {
    query,
    setQuery,
    filterCustomer,
    setFilterCustomer,
    invoicePagination,
  }
}
