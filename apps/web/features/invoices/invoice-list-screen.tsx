import { QueryStatus } from "@/components/query-status"
import { useQuery } from "@tanstack/react-query"
import { customersQuery, invoicesQuery } from "@/features/workspace/queries"
import { useInvoiceList } from "./invoice-list-state"
import { FileText, IndianRupee, Plus, Users } from "lucide-react"
import Decimal from "decimal.js"
import { useNavigate } from "react-router"
import { Link } from "react-router"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@workspace/ui/components/card"
import { Field, FieldGroup, FieldLabel } from "@workspace/ui/components/field"
import { money, type Invoice } from "@/lib/invoice"
import { FormField, Section } from "@/components/forms"
import { RecordTable } from "@/components/record-table"
import { SelectInput } from "@/components/select-input"
import { TablePagination } from "@/components/table-pagination"
import { WorkspacePage } from "@/features/workspace/workspace-page"
import { useBusinessId } from "@/features/workspace/workspace-shell"

export function InvoiceListScreen() {
  const id = useBusinessId()
  const directory = useQuery(customersQuery(id))
  const customers = directory.data ?? []
  const list = useQuery(invoicesQuery(id))
  const invoices = list.data ?? []

  const {
    query,
    setQuery,
    filterCustomer,
    setFilterCustomer,
    invoicePagination,
  } = useInvoiceList(invoices)
  const navigate = useNavigate()
  const sumInvoices = (rows: Invoice[]) =>
    money(
      rows
        .reduce((sum, row) => sum.plus(row.total || 0), new Decimal(0))
        .toNumber()
    )
  return (
    <WorkspacePage
      section="Invoices"
      title="Invoices"
      actions={
        <Button nativeButton={false} render={<Link to="/invoices/new" />}>
          <Plus /> New invoice
        </Button>
      }
    >
      <QueryStatus queries={[directory, list]} label="invoice list" />
      {directory.data && list.data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                label: "Total invoice value",
                value: money(
                  invoices
                    .filter((i) => !i.cancelled_at)
                    .reduce((sum, i) => sum + Number(i.total), 0)
                ),
                detail: "Excludes cancelled invoices",
                icon: IndianRupee,
              },
              {
                label: "Invoices",
                value: String(invoices.length).padStart(2, "0"),
                icon: FileText,
              },
              {
                label: "Customers",
                value: String(customers.length).padStart(2, "0"),
                icon: Users,
              },
            ].map(({ label, value, detail, icon: Icon }) => (
              <Card key={label}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <CardDescription>{label}</CardDescription>
                    <Icon className="size-4 text-muted-foreground" />
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight tabular-nums">
                    {value}
                  </p>
                  {detail && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {detail}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
          <Section title="All invoices">
            <RecordTable
              label="Invoices"
              search={
                <FieldGroup className="w-full sm:w-64">
                  <FormField
                    label="Search invoices"
                    value={query}
                    onChange={setQuery}
                    placeholder="Number or customer"
                  />
                </FieldGroup>
              }
              filters={
                <>
                  <Field className="w-full sm:w-52">
                    <FieldLabel htmlFor="filter-customer">Customer</FieldLabel>
                    <SelectInput
                      id="filter-customer"
                      value={filterCustomer}
                      onChange={setFilterCustomer}
                      options={[
                        { value: "", label: "All customers" },
                        ...customers.map((c) => ({
                          value: c.id,
                          label: c.name,
                        })),
                      ]}
                    />
                  </Field>
                  {(query || filterCustomer) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setQuery("")
                        setFilterCustomer("")
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </>
              }
              rows={invoicePagination.rows}
              footerLabel="Page total"
              onOpen={(i) => navigate(`/invoices/${i.id}`)}
              rowLabel={(i) => `Open invoice ${i.invoice_number}`}
              columns={[
                {
                  id: "number",
                  label: "Invoice",
                  render: (i) => i.invoice_number,
                },
                {
                  id: "date",
                  label: "Date",
                  render: (i) => i.invoice_date,
                },
                {
                  id: "customer",
                  label: "Customer",
                  render: (i) => i.billing.name,
                },
                {
                  id: "status",
                  label: "Status",
                  render: (i) => (
                    <Badge variant={i.cancelled_at ? "secondary" : "outline"}>
                      {i.cancelled_at ? "Cancelled" : "Active"}
                    </Badge>
                  ),
                },
                {
                  id: "amount",
                  label: "Amount",
                  align: "right",
                  render: (i) => money(i.total!),
                  footer: sumInvoices(invoicePagination.rows),
                },
              ]}
            />
            <TablePagination pagination={invoicePagination} label="Invoices" />
          </Section>
        </>
      )}
    </WorkspacePage>
  )
}
