import type { Customer, Invoice } from "@/lib/invoice"
import { useQueryClient, useMutation } from "@tanstack/react-query"
import { afterWrite } from "@/features/workspace/queries"
import { EditControls } from "@/components/edit-controls"

import { useState, type FormEvent } from "react"
import { Button } from "@workspace/ui/components/button"
import { Field, FieldLabel } from "@workspace/ui/components/field"
import { FormField, Section } from "@/components/forms"
import { SelectInput } from "@/components/select-input"
import { WorkspacePage } from "@/features/workspace/workspace-page"
import { useBusinessId } from "@/features/workspace/workspace-shell"
import {
  useDraft,
  useDraftNavigation,
} from "@/features/workspace/draft-navigation"
import { today } from "@/lib/invoice"
import { supabase } from "@/lib/supabase"

export type LedgerKind = "payments" | "purchases"
export type LedgerRow = {
  id: string
  customer_id: string
  invoice_id: string | null
  payment_date: string
  amount: number
  payment_method: string | null
  received_to: string | null
  purchase_date: string
  supplier_id: string
  invoice_number: string
  taxable_amount: number
  cgst: number
  sgst: number
  igst: number
  total: number
}
const billAmounts = [
  ["taxable_amount", "Taxable amount"],
  ["cgst", "CGST"],
  ["sgst", "SGST"],
  ["igst", "IGST"],
  ["total", "Printed bill total"],
] as const

export function LedgerForm({
  customers,
  invoices,
  kind,
  row,
  onClose,
  onSaved,
}: {
  customers: Customer[]
  invoices: Pick<Invoice, "id" | "customer_id" | "invoice_number">[]
  kind: LedgerKind
  row?: LedgerRow
  onClose: () => void
  onSaved: () => void
}) {
  const payment = kind === "payments"
  const singular = payment ? "payment" : "purchase"
  const businessId = useBusinessId()
  const { setDirty, isActive } = useDraft()
  const { confirmNavigation } = useDraftNavigation()
  const [editing, setEditing] = useState(!row)
  const [initialValues] = useState(() => ({
    date: (payment ? row?.payment_date : row?.purchase_date) ?? today(),
    customer_id: row?.customer_id ?? "",
    invoice_id: row?.invoice_id ?? "",
    amount: String(row?.amount ?? ""),
    payment_method: row?.payment_method ?? "",
    received_to: row?.received_to ?? "",
    invoice_number: row?.invoice_number ?? "",
    supplier_id: row?.supplier_id ?? "",
    taxable_amount: String(row?.taxable_amount ?? ""),
    cgst: String(row?.cgst ?? 0),
    sgst: String(row?.sgst ?? 0),
    igst: String(row?.igst ?? 0),
    total: String(row?.total ?? ""),
  }))
  const [values, setValues] = useState(initialValues)
  const [error, setError] = useState("")
  const client = useQueryClient()
  const write = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const table = supabase!.from(kind)
      const request = row
        ? table.update(payload).eq("id", row.id).eq("business_id", businessId)
        : table.insert({ ...payload, business_id: businessId })
      const result = await request.select("id").single()
      if (result.error) throw result.error
    },
    onSuccess: () => afterWrite.ledger(client, businessId, kind),
  })
  const saving = write.isPending

  function change(key: keyof typeof values, value: string) {
    setValues((current) => ({
      ...current,
      [key]: value,
      ...(key === "customer_id" ? { invoice_id: "" } : {}),
    }))
    setDirty(true)
  }
  function field(
    key: keyof typeof values,
    label: string,
    type = "text",
    required = false
  ) {
    return (
      <FormField
        key={key}
        label={label}
        type={type}
        value={values[key]}
        onChange={(value) => change(key, value)}
        required={required}
        step={type === "number" ? "0.01" : undefined}
        min={type === "number" && !payment ? "0" : undefined}
      />
    )
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!editing || saving) return
    if (!payment && !values.supplier_id)
      return setError("Choose a supplier from Customers.")
    if (!values.date) return setError("Choose a date.")
    if (payment && (!values.customer_id || !Number(values.amount)))
      return setError("Choose a customer and enter a non-zero amount.")
    if (
      !payment &&
      (!values.invoice_number.trim() ||
        billAmounts.some(
          ([key]) => !values[key].trim() || Number(values[key]) < 0
        ))
    )
      return setError("Enter the supplier invoice number and all bill amounts.")
    const payload = payment
      ? {
          payment_date: values.date,
          customer_id: values.customer_id,
          invoice_id: values.invoice_id || null,
          amount: values.amount,
          payment_method: values.payment_method.trim() || null,
          received_to: values.received_to.trim() || null,
        }
      : {
          purchase_date: values.date,
          invoice_number: values.invoice_number.trim(),
          supplier_id: values.supplier_id,
          ...Object.fromEntries(billAmounts.map(([key]) => [key, values[key]])),
        }
    setError("")
    try {
      await write.mutateAsync(payload)
      if (isActive()) {
        setDirty(false)
        onSaved()
      }
    } catch (e) {
      if (isActive()) {
        setError(
          e && typeof e === "object" && "message" in e
            ? String(e.message)
            : "Unable to save this record."
        )
      }
    }
  }
  const customerOptions = customers.map((c) => ({
    label: !payment && c.gstin ? `${c.name} · ${c.gstin}` : c.name,
    value: c.id,
  }))
  const invoiceOptions = invoices
    .filter((i) => i.customer_id === values.customer_id)
    .map((i) => ({ label: i.invoice_number || i.id, value: i.id }))
  if (
    values.customer_id &&
    !customerOptions.some((c) => c.value === values.customer_id)
  )
    customerOptions.push({
      label: values.customer_id,
      value: values.customer_id,
    })
  if (
    values.invoice_id &&
    !invoiceOptions.some((i) => i.value === values.invoice_id)
  )
    invoiceOptions.push({ label: values.invoice_id, value: values.invoice_id })
  return (
    <WorkspacePage
      section={payment ? "Payments" : "Purchases"}
      record={
        row
          ? payment
            ? row.payment_date
            : row.invoice_number
          : `New ${singular}`
      }
      onSectionClick={() => {
        if (!saving && confirmNavigation()) onClose()
      }}
      title={
        row
          ? payment
            ? "Payment details"
            : "Purchase details"
          : `Record ${singular}`
      }
      actions={
        <div className="flex gap-2">
          {row && !editing && (
            <Button variant="outline" onClick={onClose}>
              Back to {kind}
            </Button>
          )}
          <EditControls
            form="ledger-form"
            editing={editing}
            busy={saving}
            onEdit={() => setEditing(true)}
            onCancel={() => {
              setDirty(false)
              if (!row) return onClose()
              setValues(initialValues)
              setError("")
              setEditing(false)
            }}
          />
        </div>
      }
      error={error}
    >
      <form id="ledger-form" onSubmit={save}>
        <fieldset disabled={!editing || saving} className="grid gap-6">
          <Section
            title={payment ? "Receipt details" : "Supplier bill"}
            description={
              payment
                ? "Use a negative amount for an account adjustment."
                : "Enter the amounts as printed on the bill."
            }
          >
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {field(
                "date",
                payment ? "Payment date" : "Purchase date",
                "date",
                true
              )}
              {payment ? (
                <>
                  <Field>
                    <FieldLabel htmlFor="payment-customer">Customer</FieldLabel>
                    <SelectInput
                      id="payment-customer"
                      value={values.customer_id}
                      onChange={(v) => change("customer_id", v)}
                      options={customerOptions}
                      placeholder="Select customer"
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="payment-invoice">Invoice</FieldLabel>
                    <SelectInput
                      id="payment-invoice"
                      value={values.invoice_id}
                      onChange={(v) => change("invoice_id", v)}
                      options={[
                        { value: "", label: "On account" },
                        ...invoiceOptions,
                      ]}
                    />
                  </Field>
                  {field("amount", "Amount (₹)", "number", true)}
                  {field("payment_method", "Payment method")}
                  {field("received_to", "Received to")}
                </>
              ) : (
                <>
                  {field(
                    "invoice_number",
                    "Supplier invoice number",
                    "text",
                    true
                  )}
                  <Field>
                    <FieldLabel htmlFor="purchase-supplier">
                      Supplier
                    </FieldLabel>
                    <SelectInput
                      id="purchase-supplier"
                      value={values.supplier_id}
                      onChange={(v) => change("supplier_id", v)}
                      options={customerOptions}
                      placeholder="Select a customer as supplier"
                      required
                    />
                    {!customers.length && (
                      <p className="text-sm text-muted-foreground">
                        Add the supplier in Customers before recording a
                        purchase.
                      </p>
                    )}
                  </Field>
                </>
              )}
            </div>
          </Section>
          {!payment && (
            <Section title="Bill amounts">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {billAmounts.map(([key, label]) =>
                  field(key, label + " (₹)", "number", true)
                )}
              </div>
            </Section>
          )}
        </fieldset>
      </form>
    </WorkspacePage>
  )
}
