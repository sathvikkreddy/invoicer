import Decimal from "decimal.js"

export type Address = {
  name: string
  gstin: string
  address: string
  state_code: string
}
export type Customer = Address & {
  id: string
  shipping: Address
  terms: string
}
export type Business = Address & { email: string; phone: string }
export type BusinessWorkspace = Business & {
  id: string
  invoice_prefix: string
}
export type InvoiceDefaults = {
  notes: string
  vehicle_number: string
  item_title: string
  item_hsn: string
  item_unit: string
}
export const emptyDefaults = (): InvoiceDefaults => ({
  notes: "",
  vehicle_number: "",
  item_title: "",
  item_hsn: "",
  item_unit: "Nos",
})
export type Item = {
  title: string
  description: string
  hsn: string
  quantity: string
  unit: string
  unit_price: string
}
export type Invoice = {
  id: string
  business_id?: string
  created_by?: string | null
  invoice_number?: string
  financial_year?: number
  cancelled_at?: string | null
  cancellation_reason?: string
  legacy_source?: { cancellation_date_unknown?: boolean } | null
  version?: number
  invoice_date: string
  customer_id: string
  seller?: Business
  billing: Address
  shipping: Address
  po_reference: string
  vehicle_number: string
  eway_number: string
  terms: string
  notes: string
  transport: string
  items: Item[]
  total?: number
}
export const emptyAddress = (): Address => ({
  name: "",
  gstin: "",
  address: "",
  state_code: "36",
})
export const emptyItem = (defaults?: Partial<InvoiceDefaults>): Item => ({
  title: defaults?.item_title || "",
  description: "",
  hsn: defaults?.item_hsn || "",
  quantity: "1",
  unit: defaults?.item_unit || "Nos",
  unit_price: "",
})
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
export const newInvoice = (defaults?: Partial<InvoiceDefaults>): Invoice => ({
  id: crypto.randomUUID(),
  invoice_date: today(),
  customer_id: "",
  billing: emptyAddress(),
  shipping: emptyAddress(),
  po_reference: "",
  vehicle_number: defaults?.vehicle_number || "",
  eway_number: "",
  terms: "",
  notes: defaults?.notes || "",
  transport: "0",
  items: [emptyItem(defaults)],
})
export function totals(items: Item[], transport: string, sameState: boolean) {
  const number = (v: string) => {
    try {
      const d = new Decimal(v || 0)
      return d.isFinite() ? d : new Decimal(0)
    } catch {
      return new Decimal(0)
    }
  }
  const subtotal = items.reduce(
    (sum, item) =>
      sum.plus(
        number(item.quantity)
          .mul(number(item.unit_price))
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      ),
    new Decimal(0)
  )
  const taxable = subtotal.plus(number(transport))
  const cgst = sameState
    ? taxable.mul("0.09").toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    : new Decimal(0)
  const igst = sameState
    ? new Decimal(0)
    : taxable.mul("0.18").toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
  return {
    subtotal: subtotal.toFixed(2),
    cgst: cgst.toFixed(2),
    sgst: cgst.toFixed(2),
    igst: igst.toFixed(2),
    total: taxable.plus(cgst.mul(2)).plus(igst).toFixed(2),
  }
}
export const money = (value: string | number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(Number(value))

// Copy editable values, never database position/amount/foreign-key metadata.
export const copyItem = (item: Item): Item => ({
  title: item.title,
  description: item.description,
  hsn: item.hsn,
  quantity: String(item.quantity),
  unit: item.unit,
  unit_price: String(item.unit_price),
})
