"use client"
import { Plus, Trash2, Copy, ClipboardPaste } from "lucide-react"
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
import { AddressFields, FormField, FormSelect, Section } from "./forms"
import { ValidatedForm } from "./validated-form"
import { ItemAutocomplete } from "./item-autocomplete"
import { invoiceSchema } from "@/lib/validation"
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
  invoice: e,
  customers,
  business,
  defaults,
  busy,
  onChange,
  onSave,
}: {
  invoice: Invoice
  customers: Customer[]
  business: Business
  defaults: InvoiceDefaults
  busy: boolean
  onChange: (invoice: Invoice) => void
  onSave: (invoice: Invoice, event: React.FormEvent) => void | Promise<void>
}) {
  const sum = totals(
    e.items,
    e.transport,
    e.billing.state_code === (e.seller || business).state_code
  )
  return (
    <ValidatedForm
      id="invoice-editor"
      schema={invoiceSchema}
      values={e}
      onSubmit={onSave}
    >
      <fieldset
        disabled={busy || Boolean(e.cancelled_at)}
        className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
      >
        <div className="flex min-w-0 flex-col gap-6">
          <Section
            title="Invoice details"
            description={
              e.invoice_number
                ? "Your invoice number stays the same when you edit."
                : "An invoice number is assigned when you save."
            }
          >
            <FieldGroup className="grid md:grid-cols-2 2xl:grid-cols-3">
              <FormField
                name="invoice_date"
                label="Invoice date"
                type="date"
                value={e.invoice_date}
                onChange={(v) => onChange({ ...e, invoice_date: v })}
                required
                min={e.financial_year ? `${e.financial_year}-04-01` : undefined}
                max={
                  e.financial_year ? `${e.financial_year + 1}-03-31` : undefined
                }
              />
              <FormSelect
                name="customer_id"
                label="Customer"
                id="customer"

                required
                value={e.customer_id}
                onChange={(value) => {
                  const c = customers.find((c) => c.id === value)
                  if (c)
                    onChange({
                      ...e,
                      customer_id: c.id,
                      billing: {
                        name: c.name,
                        gstin: c.gstin,
                        address: c.address,
                        state_code: c.state_code,
                      },
                      shipping: c.shipping?.name
                        ? c.shipping
                        : {
                            name: c.name,
                            gstin: c.gstin,
                            address: c.address,
                            state_code: c.state_code,
                          },
                      terms: c.terms,
                    })
                }}
                placeholder="Select a customer"
                options={customers.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
              <FormField
                name="po_reference"
                label="PO reference and date"
                value={e.po_reference}
                onChange={(v) => onChange({ ...e, po_reference: v })}
              />
              <FormField
                name="vehicle_number"
                label="Vehicle number"
                value={e.vehicle_number}
                onChange={(v) => onChange({ ...e, vehicle_number: v })}
              />
              <FormField
                name="eway_number"
                label="E-way bill number"
                value={e.eway_number}
                onChange={(v) => onChange({ ...e, eway_number: v })}
              />
            </FieldGroup>
            {!customers.length && (
              <p className="mt-4 text-sm text-muted-foreground">
                Add a customer in Customers before saving your first invoice.
              </p>
            )}
          </Section>
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Bill to">
              <AddressFields
                name="billing"
                prefix="Billing"
                value={e.billing}
                onChange={(v) => onChange({ ...e, billing: v })}
              />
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
                          onChange({ ...e, shipping: { ...e.billing } })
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
              <AddressFields
                name="shipping"
                prefix="Shipping"
                value={e.shipping}
                onChange={(v) => onChange({ ...e, shipping: v })}
              />
            </Section>
          </div>
          <Section title="Items">
            <div className="flex flex-col gap-5">
              {e.items.map((item, index) => (
                <div
                  key={index}
                  className="flex flex-col gap-4 rounded-lg border p-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Item {index + 1}</p>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Copy item ${index + 1}`}
                        onClick={() =>
                          onChange({
                            ...e,
                            items: [
                              ...e.items.slice(0, index + 1),
                              copyItem(item),
                              ...e.items.slice(index + 1),
                            ],
                          })
                        }
                      >
                        <Copy data-icon="inline-start" />
                        Copy
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove item ${index + 1}`}
                        disabled={e.items.length === 1}
                        onClick={() =>
                          onChange({
                            ...e,
                            items: e.items.filter((_, n) => n !== index),
                          })
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <FieldGroup className="grid md:grid-cols-2">
                    {(
                      [
                        ["title", "Product name"],
                        ["description", "Description"],
                        ["hsn", "HSN"],
                        ["quantity", "Quantity"],
                        ["unit_price", "Unit price"],
                      ] as const
                    ).map(([key, label]) =>
                      key === "title" || key === "description" ? (
                        <ItemAutocomplete
                          key={key}
                          name={`items.${index}.${key}`}
                          label={`${label} · ${index + 1}`}
                          value={item[key]}
                          customerId={e.customer_id}
                          searchField={key}
                          onChange={(value) =>
                            onChange({
                              ...e,
                              items: e.items.map((row, n) =>
                                n === index ? { ...row, [key]: value } : row
                              ),
                            })
                          }
                          onSelect={(value) =>
                            onChange({
                              ...e,
                              items: e.items.map((row, n) =>
                                n === index ? value : row
                              ),
                            })
                          }
                        />
                      ) : (
                        <FormField
                          key={key}
                          name={`items.${index}.${key}`}
                          label={`${label} · ${index + 1}`}
                          value={item[key]}
                          onChange={(v) =>
                            onChange({
                              ...e,
                              items: e.items.map((i, n) =>
                                n === index ? { ...i, [key]: v } : i
                              ),
                            })
                          }
                          required={key !== "hsn"}
                          type={
                            key === "quantity" || key === "unit_price"
                              ? "number"
                              : "text"
                          }
                          min={key === "quantity" ? "0.01" : "0"}
                          step="0.01"
                        />
                      )
                    )}
                    <FormSelect
                      name={`items.${index}.unit`}
                      label={`Unit · ${index + 1}`}
                      id={`unit-${index}`}

                      value={item.unit}
                      onChange={(value) =>
                        onChange({
                          ...e,
                          items: e.items.map((i, n) =>
                            n === index ? { ...i, unit: value } : i
                          ),
                        })
                      }
                      options={[
                        { value: "Nos", label: "Nos (pieces)" },
                        { value: "Kgs", label: "Kgs (kilograms)" },
                      ]}
                    />
                  </FieldGroup>
                  <p className="text-right text-sm font-medium">
                    Amount {money(totals([item], "0", true).subtotal)}
                  </p>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                className="self-start"
                onClick={() =>
                  onChange({ ...e, items: [...e.items, emptyItem(defaults)] })
                }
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
                  value={e[key]}
                  onChange={(v) => onChange({ ...e, [key]: v })}
                  multiline={key === "notes"}
                />
              ))}
            </FieldGroup>
          </Section>
        </div>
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
                  value={e.transport}
                  onChange={(v) => onChange({ ...e, transport: v })}
                />
              </FieldGroup>
              <dl className="flex flex-col gap-3">
                {[
                  ["Items subtotal", sum.subtotal],
                  ["CGST · 9%", sum.cgst],
                  ["SGST · 9%", sum.sgst],
                  ["IGST · 18%", sum.igst],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd>{money(value!)}</dd>
                  </div>
                ))}
              </dl>
              <Separator />
              <div className="flex flex-col gap-1">
                <span className="text-sm text-muted-foreground">
                  Invoice total
                </span>
                <span className="text-3xl font-semibold tracking-tight tabular-nums">
                  {money(sum.total)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                GST applies to the item subtotal and transport. Preview never
                saves. Save to device validates and saves any changes before
                exporting.
              </p>
            </CardContent>
          </Card>
        </div>
      </fieldset>
    </ValidatedForm>
  )
}
