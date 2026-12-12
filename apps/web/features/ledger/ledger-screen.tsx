import { QueryStatus } from "@/components/query-status"
;("use client")

import { useState } from "react"
import {
  keys,
  customersQuery,
  invoiceReferencesQuery,
} from "@/features/workspace/queries"
import { useQuery } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { FormField, NoRecords, Section } from "@/components/forms"
import { RecordTable } from "@/components/record-table"
import {
  TablePagination,
  useTablePagination,
} from "@/components/table-pagination"
import { WorkspacePage } from "@/features/workspace/workspace-page"
import { useBusinessId } from "@/features/workspace/workspace-shell"
import { money } from "@/lib/invoice"
import { supabase } from "@/lib/supabase"
import { LedgerForm, type LedgerRow, type LedgerKind } from "./ledger-form"

export function LedgerScreen({ kind }: { kind: LedgerKind }) {
  const businessId = useBusinessId()
  const directory = useQuery(customersQuery(businessId))
  const invoiceList = useQuery({
    ...invoiceReferencesQuery(businessId),
    enabled: kind === "payments",
  })
  const customers = directory.data ?? []
  const invoices = invoiceList.data ?? []
  const payment = kind === "payments"
  const section = payment ? "Payments" : "Purchases"
  const singular = payment ? "payment" : "purchase"
  const dateKey = payment ? "payment_date" : "purchase_date"
  const [editing, edit] = useState<LedgerRow | "new" | null>(null)
  const [query, setQuery] = useState("")
  const ledger = useQuery({
    queryKey: keys.ledger(businessId, kind),
    queryFn: async ({ signal }) => {
      const records: LedgerRow[] = []
      const size = 250
      for (let offset = 0; ; offset += size) {
        const result = await supabase!
          .from(kind)
          .select("*")
          .eq("business_id", businessId)
          .order(dateKey, { ascending: false })
          .order("id")
          .range(offset, offset + size - 1)
          .abortSignal(signal)
        if (result.error) throw result.error
        records.push(...(result.data as LedgerRow[]))
        if (result.data.length < size) break
      }
      return records
    },
  })
  const rows = ledger.data ?? []
  const queries = payment
    ? [ledger, directory, invoiceList]
    : [ledger, directory]
  const customersById = new Map(customers.map((c) => [c.id, c]))
  const numbers = new Map(invoices.map((i) => [i.id, i.invoice_number]))
  function party(row: LedgerRow) {
    const id = payment ? row.customer_id : row.supplier_id
    return customersById.get(id)?.name || id
  }
  function reference(row: LedgerRow) {
    return payment
      ? row.invoice_id
        ? numbers.get(row.invoice_id) || row.invoice_id
        : "On account"
      : row.invoice_number
  }
  const matches = rows.filter((row) =>
    [
      party(row),
      reference(row),
      row.received_to,
      row.payment_method,
      customersById.get(row.supplier_id)?.gstin,
      row[dateKey],
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )
  const pagination = useTablePagination(matches, query)

  if (editing)
    return (
      <LedgerForm
        customers={customers}
        invoices={invoices}
        kind={kind}
        row={editing === "new" ? undefined : editing}
        onClose={() => edit(null)}
        onSaved={() => edit(null)}
      />
    )
  return (
    <WorkspacePage
      section={section}
      title={section}

      actions={
        <Button
          disabled={queries.some((query) => query.data === undefined)}
          onClick={() => edit("new")}
        >
          <Plus /> Record {singular}
        </Button>
      }
    >
      <Section title={payment ? "Customer payments" : "Supplier bills"}>
        <QueryStatus queries={queries} label={kind} />
        {queries.every((query) => query.data !== undefined) && (
          <>
            <RecordTable
              label={section}
              search={
                <FormField
                  label={`Search ${kind}`}
                  value={query}
                  onChange={setQuery}
                  placeholder={
                    payment
                      ? "Customer, invoice or method"
                      : "Supplier, GSTIN or invoice"
                  }
                />
              }
              rows={pagination.rows}
              footerLabel={`${matches.length} ${kind}`}
              onOpen={edit}
              rowLabel={(r) => `Open ${singular} for ${party(r)}`}
              columns={[
                { id: "date", label: "Date", render: (r) => r[dateKey] },
                {
                  id: "party",
                  label: payment ? "Customer" : "Supplier",
                  render: party,
                },
                { id: "invoice", label: "Invoice", render: reference },
                {
                  id: "detail",
                  label: payment ? "Method" : "GSTIN",
                  render: (r) =>
                    (payment
                      ? r.payment_method
                      : customersById.get(r.supplier_id)?.gstin) || "—",
                },
                {
                  id: "amount",
                  label: payment ? "Amount" : "Bill total",
                  align: "right",
                  render: (r) => money(payment ? r.amount : r.total),
                },
              ]}
            />
            {matches.length ? (
              <TablePagination pagination={pagination} label={section} />
            ) : (
              <NoRecords
                title={query ? "No matching records" : `No ${kind} yet`}
                description={
                  query
                    ? "Try a different search."
                    : `Record your first ${singular} to get started.`
                }
              />
            )}
          </>
        )}
      </Section>
    </WorkspacePage>
  )
}
