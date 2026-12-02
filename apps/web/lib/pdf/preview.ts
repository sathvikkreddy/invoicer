import Decimal from "decimal.js"
import { totals, type Address, type Business } from "../invoice"
import type { PdfInvoice } from "./invoice-document"

// Missing/invalid form values are display fallbacks, never save-time validation.
const text = (value: unknown, max = 2000) =>
  typeof value === "string" ? value.slice(0, max) : ""
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {}
const number = (value: unknown) => {
  try {
    const n = new Decimal(
      text(value) || (typeof value === "number" ? value : 0)
    )
    return n.isFinite() && n.abs().lte("1e12") ? n.toFixed(2) : "0.00"
  } catch {
    return "0.00"
  }
}
function address(value: unknown): Address {
  const a = object(value)
  return {
    name: text(a.name),
    address: text(a.address),
    gstin: text(a.gstin),
    state_code: text(a.state_code),
  }
}
export function previewInvoice(value: unknown, business: Business): PdfInvoice {
  const e = object(value),
    savedSeller = object(e.seller)
  const seller =
    e.invoice_number && savedSeller.name
      ? {
          ...address(savedSeller),
          email: text(savedSeller.email),
          phone: text(savedSeller.phone),
        }
      : business
  const billing = address(e.billing),
    shipping = address(e.shipping)
  const items = (Array.isArray(e.items) ? e.items : []).map((value) => {
    const item = object(value)
    return {
      title: text(item.title),
      description: text(item.description, 20000),
      hsn: text(item.hsn),
      unit: text(item.unit),
      quantity: number(item.quantity),
      unit_price: number(item.unit_price),
    }
  })
  const transport = number(e.transport),
    sum = totals(items, transport, billing.state_code === seller.state_code)
  const date = text(e.invoice_date)
  const validDate =
    /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date))
  return {
    id: text(e.id),
    invoice_number: text(e.invoice_number) || "Number assigned on save",
    preview: true,
    invoice_date: validDate ? date : "",
    seller,
    billing,
    shipping,
    cancelled_at: text(e.cancelled_at) || null,
    cancellation_reason: text(e.cancellation_reason),
    po_reference: text(e.po_reference),
    vehicle_number: text(e.vehicle_number),
    eway_number: text(e.eway_number),
    terms: text(e.terms, 20000),
    notes: text(e.notes, 20000),
    transport,
    ...sum,
    invoice_items: items.map((item, n) => ({
      ...item,
      position: n + 1,
      amount: new Decimal(item.quantity)
        .mul(item.unit_price)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        .toFixed(2),
    })),
  }
}
