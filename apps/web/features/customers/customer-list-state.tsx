import { createContext, useContext, useState, type ReactNode } from "react"
import { paginate, usePaginationControls } from "@/components/table-pagination"
import type { Customer } from "@/lib/invoice"

function useCustomerListState() {
  const [customerQuery, setCustomerQuery] = useState("")
  const controls = usePaginationControls(customerQuery)
  return { customerQuery, setCustomerQuery, controls }
}

const ListContext = createContext<ReturnType<
  typeof useCustomerListState
> | null>(null)

export function CustomerListProvider({ children }: { children: ReactNode }) {
  const list = useCustomerListState()
  return <ListContext.Provider value={list}>{children}</ListContext.Provider>
}

export function useCustomerList(customers: Customer[]) {
  const list = useContext(ListContext)
  if (!list) throw new Error("Customer list provider is missing.")
  const { customerQuery, setCustomerQuery, controls } = list
  const shownCustomers = customers.filter((c) =>
    `${c.name} ${c.gstin}`.toLowerCase().includes(customerQuery.toLowerCase())
  )
  const customerPagination = paginate(shownCustomers, customerQuery, controls)
  return { customerQuery, setCustomerQuery, shownCustomers, customerPagination }
}
