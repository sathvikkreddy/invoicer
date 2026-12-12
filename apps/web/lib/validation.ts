import { z } from "zod"
import Decimal from "decimal.js"
import type { Business, Customer, Invoice, InvoiceDefaults } from "./invoice"

const required = (label: string) => z.string().trim().min(1, `Enter ${label}.`)
const gstin = z
  .string()
  .trim()
  .refine(
    (value) => !value || /^[0-9]{2}[A-Z0-9]{13}$/.test(value),
    "Enter a valid 15-character GSTIN, or leave it blank."
  )
function addressSchema(label: string) {
  return z.object({
    name: required(`${label} name`),
    address: required(`${label} address`),
    gstin,
    state_code: z
      .string()
      .regex(/^[0-9]{2}$/, "Enter a two-digit state code, such as 36."),
  })
}
function amount(label: string, positive = false) {
  return z.string().superRefine((value, ctx) => {
    const error = (message: string) => ctx.addIssue({ code: "custom", message })
    if (!value.trim()) return error(`Enter ${label}.`)
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value.trim()))
      return error(`Enter a valid ${label}.`)
    const number = new Decimal(value.trim())
    if (!number.isFinite()) return error(`Enter a valid ${label}.`)
    if (positive ? number.lte(0) : number.lt(0))
      return error(
        positive
          ? "Quantity must be greater than zero."
          : `${label[0]!.toUpperCase()}${label.slice(1)} cannot be negative.`
      )
    if (number.decimalPlaces() > 2)
      return error("Use no more than two decimal places.")
    if (number.gte("1000000000000"))
      return error("Use up to 12 digits before the decimal point.")
  })
}
const date = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}, "Choose a valid invoice date.")
export const invoiceSchema: z.ZodType<Invoice, Invoice> = z
  .object({
    id: z.string(),
    business_id: z.uuid().optional(),
    created_by: z.string().nullable().optional(),
    invoice_number: z.string().optional(),
    financial_year: z.number().optional(),
    version: z.number().optional(),
    cancelled_at: z.string().nullable().optional(),
    cancellation_reason: z.string().optional(),
    // Saved seller metadata is read-only and is not an editable form field.
    seller: z.custom<Business>().optional(),
    total: z.custom<number>().optional(),
    invoice_date: date,
    customer_id: required("a customer").pipe(z.uuid("Select a customer.")),
    billing: addressSchema("billing"),
    shipping: addressSchema("shipping"),
    po_reference: z.string(),
    vehicle_number: z.string(),
    eway_number: z.string(),
    terms: z.string(),
    notes: z.string(),
    transport: amount("transport charge"),
    items: z
      .array(
        z.object({
          title: required("a product name"),
          description: z.string(),
          hsn: z
            .string()
            .trim()
            .regex(
              /^(?:[0-9]{4,8})?$/,
              "Enter an HSN code with 4 to 8 digits, or leave it blank."
            ),
          quantity: amount("quantity", true),
          unit_price: amount("unit price"),
          unit: z.enum(["Nos", "Kgs"], "Select Nos or Kgs."),
        })
      )
      .min(1, "Add at least one item."),
  })
  .superRefine((invoice, ctx) => {
    if (
      invoice.financial_year &&
      invoice.invoice_date &&
      (invoice.invoice_date < `${invoice.financial_year}-04-01` ||
        invoice.invoice_date > `${invoice.financial_year + 1}-03-31`)
    )
      ctx.addIssue({
        code: "custom",
        path: ["invoice_date"],
        message: `Choose a date from 1 April ${invoice.financial_year} to 31 March ${invoice.financial_year + 1} to match this invoice number.`,
      })
  })
export const customerSchema: z.ZodType<Customer, Customer> = addressSchema(
  "customer"
).extend({
  gstin: z
    .string()
    .trim()
    .min(1, "Enter the customer's GSTIN.")
    .regex(
      /^[0-9]{2}[A-Z0-9]{13}$/,
      "Enter a valid 15-character customer GSTIN."
    ),
  id: z.string(),
  shipping: addressSchema("shipping"),
  terms: z.string(),
})
export const businessSchema: z.ZodType<Business, Business> = addressSchema(
  "business"
).extend({
  gstin: z
    .string()
    .regex(
      /^[0-9]{2}[A-Z0-9]{13}$/,
      "Enter your valid 15-character business GSTIN."
    ),
  email: z
    .string()
    .trim()
    .refine(
      (value) => !value || z.email().safeParse(value).success,
      "Enter a valid email address, or leave it blank."
    ),
  phone: z.string(),
})
export const cancellationSchema = z.object({
  reason: required("a cancellation reason").max(
    1000,
    "Keep the cancellation reason within 1,000 characters."
  ),
})

export const invoiceDefaultsSchema: z.ZodType<
  InvoiceDefaults,
  InvoiceDefaults
> = z.object({
  notes: z.string(),
  vehicle_number: z.string(),
  item_title: z.string(),
  item_hsn: z
    .string()
    .trim()
    .refine(
      (value) => !value || /^[0-9]{4,8}$/.test(value),
      "Enter an HSN code with 4 to 8 digits, or leave it blank."
    ),
  item_unit: z.enum(["Nos", "Kgs"], "Select Nos or Kgs."),
})
export const settingsSchema = z.intersection(
  businessSchema,
  z.object({ invoice_defaults: invoiceDefaultsSchema })
)
