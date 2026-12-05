import test from "node:test"
import assert from "node:assert/strict"
import {
  invoiceSchema,
  businessSchema,
  customerSchema,
  cancellationSchema,
} from "./validation"
import { newInvoice } from "./invoice"

const address = {
  name: "Example buyer",
  gstin: "36ABCDE1234F1Z5",
  address: "Hyderabad",
  state_code: "36",
}
const seller = {
  ...address,
  name: "Example seller",
  email: "owner@example.invalid",
  phone: "",
}
const valid = () => ({
  ...newInvoice(),
  invoice_date: "2026-12-01",
  customer_id: "33333333-3333-4333-8333-333333333333",
  billing: address,
  shipping: address,
  items: [
    {
      title: "Woven sacks",
      description: "",
      hsn: "39239090",
      unit: "Nos",
      quantity: "1.25",
      unit_price: "100.01",
    },
  ],
  transport: "100.25",
})
function errors(value: unknown) {
  const result = invoiceSchema.safeParse(value)
  assert.equal(result.success, false)
  return result.error!.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }))
}
test("required invoice fields return messages at their exact field paths", () => {
  const result = errors({ ...newInvoice(), invoice_date: "" })
  for (const path of [
    "invoice_date",
    "customer_id",
    "billing.name",
    "billing.address",
    "shipping.name",
    "shipping.address",
    "items.0.title",
    "items.0.unit_price",
  ])
    assert.ok(
      result.some((issue) => issue.path === path && issue.message.length > 8),
      path
    )
})
test("decimal validation permits zero prices/transport, positive fractional quantities, and rejects invalid numeric input", () => {
  assert.equal(invoiceSchema.safeParse(valid()).success, true)
  const zero = valid()
  zero.transport = "0"
  zero.items[0]!.unit_price = "0"
  zero.items[0]!.hsn = ""
  assert.equal(invoiceSchema.safeParse(zero).success, true)
  for (const [field, value, message] of [
    ["quantity", "0", "Quantity must be greater than zero."],
    ["quantity", "-1", "Quantity must be greater than zero."],
    ["quantity", "1.234", "Use no more than two decimal places."],
    ["unit_price", "12.345", "Use no more than two decimal places."],
    ["unit_price", "-1", "Unit price cannot be negative."],
    ["unit_price", "NaN", "Enter a valid unit price."],
    ["unit_price", "Infinity", "Enter a valid unit price."],
  ] as const) {
    const invoice = valid()
    invoice.items[0]![field] = value
    assert.ok(
      errors(invoice).some(
        (issue) =>
          issue.path === `items.0.${field}` && issue.message === message
      )
    )
  }
  assert.ok(
    errors({ ...valid(), transport: "1.234" }).some(
      (issue) => issue.path === "transport"
    )
  )
})
test("dates must be real calendar dates and remain in the saved financial year", () => {
  const invoice = { ...valid(), financial_year: 2026 }
  for (const date of ["2026-04-01", "2027-03-31"])
    assert.equal(
      invoiceSchema.safeParse({ ...invoice, invoice_date: date }).success,
      true
    )
  for (const date of ["2026-03-31", "2027-04-01", "2026-02-29", "2026-13-01"])
    assert.ok(
      errors({ ...invoice, invoice_date: date }).some(
        (issue) => issue.path === "invoice_date"
      )
    )
  assert.equal(
    invoiceSchema.safeParse({ ...valid(), invoice_date: "2028-02-29" }).success,
    true
  )
})
test("nested item errors follow the current array positions and optional buyer GSTINs stay optional", () => {
  const invoice = valid()
  invoice.billing = { ...address, gstin: "" }
  invoice.shipping = { ...address, gstin: "" }
  assert.equal(invoiceSchema.safeParse(invoice).success, true)
  invoice.items.push({ ...invoice.items[0]!, title: "", hsn: "12" })
  assert.ok(errors(invoice).some((issue) => issue.path === "items.1.title"))
  invoice.items.shift()
  assert.ok(errors(invoice).some((issue) => issue.path === "items.0.title"))
})
test("customer, business and cancellation forms use meaningful validation", () => {
  const customer = { ...address, id: "", shipping: address, terms: "" }
  assert.equal(customerSchema.safeParse(customer).success, true)
  assert.equal(
    customerSchema.safeParse({ ...customer, name: "   " }).success,
    false
  )
  assert.equal(businessSchema.safeParse(seller).success, true)
  assert.equal(
    businessSchema.safeParse({ ...seller, email: "invalid" }).success,
    false
  )
  assert.equal(
    businessSchema.safeParse({ ...seller, gstin: "" }).success,
    false
  )
  assert.equal(cancellationSchema.safeParse({ reason: "   " }).success, false)
  assert.equal(
    cancellationSchema.safeParse({ reason: "x".repeat(1001) }).success,
    false
  )
  assert.equal(
    cancellationSchema.parse({ reason: "  Customer cancelled order  " }).reason,
    "Customer cancelled order"
  )
})

test("invoice defaults allow blank optional text and validate HSN and units", async () => {
  const { invoiceDefaultsSchema, settingsSchema } = await import("./validation")
  const defaults = {
    notes: "",
    vehicle_number: "",
    item_title: "",
    item_hsn: "",
    item_unit: "Nos",
  }
  assert.equal(invoiceDefaultsSchema.safeParse(defaults).success, true)
  assert.equal(
    invoiceDefaultsSchema.safeParse({ ...defaults, item_hsn: "12" }).success,
    false
  )
  assert.equal(
    invoiceDefaultsSchema.safeParse({ ...defaults, item_unit: "Boxes" })
      .success,
    false
  )
  assert.equal(
    settingsSchema.safeParse({
      ...seller,
      invoice_defaults: { ...defaults, item_hsn: "39239090", item_unit: "Kgs" },
    }).success,
    true
  )
})

test("customer GSTIN is required and checked at the GSTIN field", () => {
  const customer = { ...address, id: "", shipping: address, terms: "" }
  for (const gstin of ["", "   ", "36SHORT", "ABCDE1234F1Z5"]) {
    const result = customerSchema.safeParse({ ...customer, gstin })
    assert.equal(result.success, false)
    assert.ok(
      result.error!.issues.some((issue) => issue.path.join(".") === "gstin")
    )
  }
  const missing = customerSchema.safeParse({ ...customer, gstin: "" })
  assert.equal(missing.error!.issues[0]!.message, "Enter the customer's GSTIN.")
  assert.equal(
    customerSchema.safeParse({ ...customer, gstin: "36ABCDE1234F1Z5" }).success,
    true
  )
})
