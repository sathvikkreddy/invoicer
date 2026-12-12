import { useFieldArray, useFormContext, useWatch } from "react-hook-form"
import { Plus, ClipboardPaste } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { FieldGroup } from "@workspace/ui/components/field"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@workspace/ui/components/card"
import { Separator } from "@workspace/ui/components/separator"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@workspace/ui/components/tooltip"
import {
  AddressFields,
  FormField,
  FormSelect,
  Section,
} from "@/components/forms"
import { InvoiceItemRow } from "./invoice-item-row"
import {
  totals,
  money,
  emptyItem,
  copyItem,
  type InvoiceDefaults,
  type Invoice,
  type Customer,
  type Business,
} from "@/lib/invoice"

export function InvoiceEditor({
  customers,
  business,
  defaults,
  busy,
  editing,
}: {
  customers: Customer[]
  business: Business
  defaults: InvoiceDefaults
  busy: boolean
  editing: boolean
}) {
  const {
    control,
    getValues,
    setValue,
    trigger,
    formState: { isSubmitted },
  } = useFormContext<Invoice>()
  const { fields, append, insert, remove } = useFieldArray({
    control,
    name: "items",
  })
  const [customerId, invoiceNumber, financialYear, cancelledAt] = useWatch({
    control,
    name: ["customer_id", "invoice_number", "financial_year", "cancelled_at"],
  })

  function selectCustomer(id: string) {
    const customer = customers.find((customer) => customer.id === id)
    if (!customer) return

    const billing = {
      name: customer.name,
      gstin: customer.gstin,
      address: customer.address,
      state_code: customer.state_code,
    }
    setValue("billing", billing, { shouldDirty: true })
    setValue(
      "shipping",
      customer.shipping?.name ? customer.shipping : billing,
      { shouldDirty: true }
    )
    setValue("terms", customer.terms, { shouldDirty: true })
    if (isSubmitted) void trigger(["billing", "shipping", "terms"])
  }

  return (
    <fieldset
      disabled={busy || Boolean(cancelledAt)}
      className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <Section
          title="Invoice details"
          description={
            invoiceNumber
              ? "Your invoice number stays the same when you edit."
              : "An invoice number is assigned when you save."
          }
        >
          <FieldGroup className="grid md:grid-cols-2 2xl:grid-cols-3">
            <FormField
              name="invoice_date"
              label="Invoice date"
              type="date"
              required
              min={financialYear ? `${financialYear}-04-01` : undefined}
              max={financialYear ? `${financialYear + 1}-03-31` : undefined}
            />
            <FormSelect
              name="customer_id"
              label="Customer"
              id="customer"

              required
              onChange={selectCustomer}
              placeholder="Select a customer"
              options={
                !editing && customerId
                  ? [
                      {
                        value: customerId,
                        label: getValues("billing.name") || customerId,
                      },
                    ]
                  : customers.map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))
              }
            />
            <FormField name="po_reference" label="PO reference and date" />
            <FormField name="vehicle_number" label="Vehicle number" />
            <FormField name="eway_number" label="E-way bill number" />
          </FieldGroup>
          {editing && !customers.length && (
            <p className="mt-4 text-sm text-muted-foreground">
              Add a customer in Customers before saving your first invoice.
            </p>
          )}
        </Section>
        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Bill to">
            <AddressFields name="billing" prefix="Billing" />
          </Section>
          <Section
            title="Ship to"
            action={
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Copy billing details"
                      onClick={() =>
                        setValue("shipping", getValues("billing"), {
                          shouldDirty: true,
                          shouldValidate: isSubmitted,
                        })
                      }
                    />
                  }
                >
                  <ClipboardPaste />
                </TooltipTrigger>
                <TooltipContent>Copy billing details</TooltipContent>
              </Tooltip>
            }
          >
            <AddressFields name="shipping" prefix="Shipping" />
          </Section>
        </div>
        <Section title="Items">
          <div className="flex flex-col gap-5">
            {fields.map((field, index) => (
              <InvoiceItemRow
                key={field.id}
                index={index}
                customerId={customerId}
                onlyItem={fields.length === 1}
                onCopy={() =>
                  insert(index + 1, copyItem(getValues(`items.${index}`)))
                }
                onRemove={() => remove(index)}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              className="self-start"
              onClick={() => append(emptyItem(defaults))}
            >
              <Plus data-icon="inline-start" />
              Add item
            </Button>
          </div>
        </Section>

        <Section title="Additional details">
          <FieldGroup>
            {(
              [
                ["terms", "Terms"],
                ["notes", "Notes"],
              ] as const
            ).map(([key, label]) => (
              <FormField
                key={key}
                name={key}
                label={label}
                multiline={key === "notes"}
              />
            ))}
          </FieldGroup>
        </Section>
      </div>
      <InvoiceSummary business={business} />
    </fieldset>
  )
}

function InvoiceSummary({ business }: { business: Business }) {
  const { control } = useFormContext<Invoice>()
  const [items, transport, billingState, sellerState] = useWatch({
    control,
    name: ["items", "transport", "billing.state_code", "seller.state_code"],
  })
  const sum = totals(
    items,
    transport,
    billingState === (sellerState ?? business.state_code)
  )

  return (
    <div className="xl:sticky xl:top-22">
      <Card>
        <CardHeader>
          <CardTitle>Invoice summary</CardTitle>
          <CardDescription>All amounts in INR</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <FieldGroup>
            <FormField
              name="transport"
              label="Transport charge"
              type="number"
              min="0"
              step="0.01"
              required
            />
          </FieldGroup>
          <dl className="flex flex-col gap-3">
            {[
              ["Items subtotal", sum.subtotal],
              ["CGST · 9%", sum.cgst],
              ["SGST · 9%", sum.sgst],
              ["IGST · 18%", sum.igst],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 text-sm">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{money(value!)}</dd>
              </div>
            ))}
          </dl>
          <Separator />
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">Invoice total</span>
            <span className="text-3xl font-semibold tracking-tight tabular-nums">
              {money(sum.total)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            GST applies to the item subtotal and transport. Preview never saves.
            Save to device validates and saves any changes before exporting.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
