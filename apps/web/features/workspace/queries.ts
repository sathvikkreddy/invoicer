import { QueryClient, queryOptions, type QueryKey } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"
import type {
  BusinessWorkspace,
  Customer,
  Invoice,
  InvoiceDefaults,
} from "@/lib/invoice"

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
  })

function invalidate(client: QueryClient, ...queryKeys: QueryKey[]) {
  return Promise.all(
    queryKeys.map((queryKey) => client.invalidateQueries({ queryKey }))
  )
}

export const keys = {
  settings: (id: string) => ["business", id, "settings"] as const,
  defaults: (id: string) => [...keys.settings(id), "defaults"] as const,
  profile: (id: string) => [...keys.settings(id), "profile"] as const,
  customers: (id: string) => ["business", id, "customers", "list"] as const,
  customer: (id: string, record: string) =>
    ["business", id, "customers", "detail", record] as const,
  invoices: (id: string) => ["business", id, "invoices", "list"] as const,
  invoiceReferences: (id: string) =>
    ["business", id, "invoices", "references"] as const,
  invoice: (id: string, record: string) =>
    ["business", id, "invoices", "detail", record] as const,
  history: (id: string) =>
    ["business", id, "invoices", "item-history"] as const,
  ledger: (id: string, kind: "payments" | "purchases") =>
    ["business", id, kind, "list"] as const,
}

export const afterWrite = {
  settings: (client: QueryClient, id: string) =>
    invalidate(client, keys.settings(id)),
  customer: (client: QueryClient, id: string, record?: string) =>
    invalidate(
      client,
      keys.customers(id),
      ...(record ? [keys.customer(id, record)] : [])
    ),
  invoice: (client: QueryClient, id: string, record: string) =>
    invalidate(
      client,
      keys.invoices(id),
      keys.invoice(id, record),
      keys.history(id),
      keys.invoiceReferences(id)
    ),
  ledger: (client: QueryClient, id: string, kind: "payments" | "purchases") =>
    invalidate(client, keys.ledger(id, kind)),
}

export function membershipQuery(user?: string) {
  return queryOptions({
    queryKey: ["membership", user],
    enabled: Boolean(user),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase!
        .from("business_memberships")
        .select("business_id")
        .order("created_at")
        .order("business_id")
        .limit(1)
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      return data ? String(data.business_id) : null
    },
  })
}

export function profileQuery(id: string) {
  return queryOptions({
    queryKey: keys.profile(id),
    enabled: Boolean(id),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase!
        .from("business")
        .select("*")
        .eq("id", id)
        .abortSignal(signal)
        .single()
      if (error) throw error
      return data as BusinessWorkspace
    },
  })
}

export function defaultsQuery(id: string) {
  return queryOptions({
    queryKey: keys.defaults(id),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase!
        .from("invoice_defaults")
        .select("notes,vehicle_number,item_title,item_hsn,item_unit")
        .eq("business_id", id)
        .abortSignal(signal)
        .single()
      if (error) throw error
      return data as InvoiceDefaults
    },
  })
}

export function customersQuery(id: string) {
  return queryOptions({
    queryKey: keys.customers(id),
    enabled: Boolean(id),
    queryFn: async ({ signal }) => {
      const rows: Customer[] = []
      for (;;) {
        const { data, error } = await supabase!
          .from("customers")
          .select("*")
          .eq("business_id", id)
          .order("name")
          .order("id")
          .range(rows.length, rows.length + 249)
          .abortSignal(signal)
        if (error) throw error
        rows.push(...(data as Customer[]))
        if (data.length < 250) return rows
      }
    },
  })
}

export function invoicesQuery(id: string) {
  return queryOptions({
    queryKey: keys.invoices(id),
    enabled: Boolean(id),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase!
        .from("invoices")
        .select("*")
        .eq("business_id", id)
        .order("invoice_date", { ascending: false })
        .limit(1000)
        .abortSignal(signal)
      if (error) throw error
      return data as Invoice[]
    },
  })
}

export function invoiceReferencesQuery(id: string) {
  return queryOptions({
    queryKey: keys.invoiceReferences(id),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase!
        .from("invoices")
        .select("id,customer_id,invoice_number")
        .eq("business_id", id)
        .order("invoice_date", { ascending: false })
        .limit(1000)
        .abortSignal(signal)
      if (error) throw error
      return data as Pick<Invoice, "id" | "customer_id" | "invoice_number">[]
    },
  })
}
