import { Document, Page, View, Text, Font } from "@react-pdf/renderer"
import { createTw } from "react-pdf-tailwind"
import Decimal from "decimal.js"
import type { Address, Business } from "../invoice"
import { amountInWords, currency, decimal } from "./format"

export type PdfItem = {
  position: number
  title: string
  description: string
  hsn: string
  quantity: number | string
  unit: string
  unit_price: number | string
  amount: number | string
}
export type PdfInvoice = {
  id: string
  invoice_number: string
  preview?: boolean
  invoice_date: string
  cancelled_at?: string | null
  legacy_source?: { cancellation_date_unknown?: boolean } | null
  cancellation_reason?: string
  seller: Business
  billing: Address
  shipping: Address
  po_reference: string
  vehicle_number: string
  eway_number: string
  terms: string
  notes: string
  transport: number | string
  subtotal: number | string
  cgst: number | string
  sgst: number | string
  igst: number | string
  total: number | string
  invoice_items: PdfItem[]
}

// Keep long, unbroken references within their columns without adding visible hyphens.
Font.registerHyphenationCallback((word) =>
  word.length > 24 ? word.match(/.{1,20}/gu) || [word] : [word]
)
const tw = createTw({})
const rule = "0.55 solid #111111"
const row = { ...tw("flex-row"), borderLeft: rule, borderBottom: rule }
const cell = { ...tw("px-1 py-0.5"), borderRight: rule }
const gridWidth = (cells: number) => `${cells * 5}%`
const s = {
  page: {
    padding: 18,
    paddingBottom: 34,
    fontFamily: "Times-Roman",
    fontSize: 10,
    lineHeight: 1.2,
  },
  header: { ...tw("text-center py-1"), border: rule },
  name: tw("text-xl font-bold uppercase"),
  invoiceTitle: { ...tw("text-base font-bold mt-1 pt-1"), borderTop: rule },
  strong: tw("font-bold"),
  small: tw("text-xs"),
  label: tw("font-bold"),
  meta: row,
  metaCell: { ...cell, flex: 1 },
  addresses: row,
  address: { ...cell, flex: 1 },
  row: { ...row, minHeight: 60 },
  cell,
  right: tw("text-right"),
  desc: tw("mt-1"),
  tableHeader: { ...row, ...tw("font-bold text-center"), fontSize: 9 },
  summary: row,
  words: { ...cell, width: gridWidth(10) },
  totals: { width: gridWidth(10), borderRight: rule },
  totalLine: {
    ...tw("flex-row justify-between px-1 py-0.5"),
    borderBottom: rule,
  },
  grandTotal: tw("flex-row justify-between px-1 py-1 font-bold"),
  section: { ...cell, width: gridWidth(8) },
  sign: {
    ...cell,
    width: gridWidth(8),
    ...tw("text-center justify-between"),
    minHeight: 82,
  },
  footer: { ...tw("absolute text-right"), bottom: 13, right: 18, fontSize: 8 },
}
const widths = [1, 9, 2, 2, 2, 2, 2].map(gridWidth)
function AddressBlock({ label, value }: { label: string; value: Address }) {
  return (
    <View style={s.address}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.strong}>{value.name}</Text>
      <Text>{value.address}</Text>
      <Text style={{ marginTop: 6 }}>
        GSTIN: {value.gstin || "Unregistered"}
      </Text>
      <Text>State code: {value.state_code}</Text>
    </View>
  )
}
export function InvoiceDocument({ invoice: i }: { invoice: PdfInvoice }) {
  return (
    <Document
      title={`${i.preview ? "PREVIEW - " : ""}${i.cancelled_at ? "CANCELLED - " : ""}Tax Invoice ${i.invoice_number}`}
      author={i.seller.name}
      subject="Tax invoice"
    >
      <Page size="A4" style={s.page} wrap>
        <View style={s.header} fixed>
          <Text style={s.name}>{i.seller.name}</Text>
          <Text>{i.seller.address}</Text>
          {i.seller.email && <Text>Email ID: {i.seller.email}</Text>}
          {i.seller.phone && <Text>Cell No.: {i.seller.phone}</Text>}
          <Text>GSTIN: {i.seller.gstin}</Text>
          <Text style={s.invoiceTitle}>TAX INVOICE</Text>
          {i.preview && <Text>PREVIEW - UNSAVED</Text>}
          {i.cancelled_at && <Text>CANCELLED</Text>}
        </View>
        <View wrap={false}>
          {i.cancelled_at && (
            <View
              style={{
                padding: 10,
                marginBottom: 12,
                backgroundColor: "#fff1f2",
                border: "0.5 solid #d4a0a7",
              }}
            >
              <Text style={s.strong}>
                CANCELLED INVOICE - Not an active invoice
              </Text>
              {!i.legacy_source?.cancellation_date_unknown && (
                <Text>
                  Cancelled on{" "}
                  {new Date(i.cancelled_at).toLocaleDateString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}
                </Text>
              )}
              <Text>Reason: {i.cancellation_reason}</Text>
            </View>
          )}
          <View style={[s.meta, s.strong]}>
            <Text style={s.metaCell}>Invoice No: {i.invoice_number}</Text>
            <Text style={s.metaCell}>
              Invoice Date:{" "}
              {i.invoice_date.split("-").reverse().join("-") || "Date not set"}
            </Text>
          </View>
          <View style={s.meta}>
            <Text style={s.metaCell}>State code: {i.seller.state_code}</Text>
            <Text style={s.metaCell}>E-Way Bill No: {i.eway_number}</Text>
          </View>
          <View style={s.meta}>
            <Text style={s.metaCell}>P.O No &amp; Date: {i.po_reference}</Text>
            <Text style={s.metaCell}>Vehicle No: {i.vehicle_number}</Text>
          </View>
          <View style={s.addresses}>
            <AddressBlock label="Bill to" value={i.billing} />
            <AddressBlock label="Ship to" value={i.shipping} />
          </View>
        </View>
        <View style={s.tableHeader} fixed minPresenceAhead={50}>
          {[
            "S.No",
            "Product / description",
            "HSN",
            "Quantity",
            "Unit",
            "Unit price",
            "Amount",
          ].map((label, n) => (
            <Text
              key={label}
              style={[s.cell, { width: widths[n] }, n >= 3 ? s.right : {}]}
            >
              {label}
            </Text>
          ))}
        </View>
        {[...i.invoice_items]
          .sort((a, b) => a.position - b.position)
          .map((item, n) => (
            <View
              key={item.position}
              style={s.row}
              minPresenceAhead={n === i.invoice_items.length - 1 ? 160 : 0}
              wrap={item.description.length > 1200 || item.title.length > 250}
            >
              <Text style={[s.cell, { width: widths[0] }]}>{n + 1}</Text>
              <View style={[s.cell, { width: widths[1] }]}>
                <Text style={s.strong}>{item.title}</Text>
                {item.description && (
                  <Text style={s.desc}>{item.description}</Text>
                )}
              </View>
              <Text style={[s.cell, { width: widths[2] }]}>{item.hsn}</Text>
              <Text style={[s.cell, s.right, { width: widths[3] }]}>
                {decimal(item.quantity)}
              </Text>
              <Text style={[s.cell, s.right, { width: widths[4] }]}>
                {item.unit}
              </Text>
              <Text style={[s.cell, s.right, { width: widths[5] }]}>
                {decimal(item.unit_price)}
              </Text>
              <Text style={[s.cell, s.right, { width: widths[6] }]}>
                {decimal(item.amount)}
              </Text>
            </View>
          ))}
        {Array.from(
          { length: Math.max(0, 4 - i.invoice_items.length) },
          (_, index) => (
            <View key={index} style={s.row} wrap={false}>
              {widths.map((width, n) => (
                <View key={n} style={[s.cell, { width }]} />
              ))}
            </View>
          )
        )}
        <View style={s.meta}>
          <Text style={[s.cell, s.right, { width: gridWidth(14) }]}>
            Total Quantity:{" "}
            {i.invoice_items
              .reduce((sum, item) => sum.plus(item.quantity), new Decimal(0))
              .toFixed(2)}
          </Text>
          <View style={[s.cell, { width: gridWidth(6) }]} />
        </View>
        <View style={s.summary} wrap={false}>
          <View style={s.words}>
            <Text style={s.label}>Amount in words</Text>
            <Text style={s.strong}>{amountInWords(i.total)}</Text>
            <Text style={[s.small, { marginTop: 8 }]}>
              All amounts in Indian Rupees (INR).
            </Text>
          </View>
          <View style={s.totals}>
            {[
              ["Items subtotal", i.subtotal],
              ["Transport", i.transport],
              ...(Number(i.igst) > 0
                ? [["IGST (18%)", i.igst]]
                : [
                    ["CGST (9%)", i.cgst],
                    ["SGST (9%)", i.sgst],
                  ]),
            ].map(([label, value]) => (
              <View key={label} style={s.totalLine}>
                <Text>{label}</Text>
                <Text>
                  <Text style={{ fontFamily: "InvoiceSans" }}>₹</Text>
                  {currency(value!).slice(1)}
                </Text>
              </View>
            ))}
            <View style={s.grandTotal}>
              <Text>Total</Text>
              <Text>
                <Text style={{ fontFamily: "InvoiceSans" }}>₹</Text>
                {currency(i.total).slice(1)}
              </Text>
            </View>
          </View>
        </View>
        <View style={s.meta}>
          <View style={s.section}>
            <Text style={s.label}>Notes</Text>
            <Text>{i.notes}</Text>
            <Text style={[s.label, tw("mt-2")]}>Terms</Text>
            <Text>{i.terms}</Text>
          </View>
          <View style={[s.cell, { width: gridWidth(4) }]} />
          <View style={s.sign} wrap={false}>
            <Text style={s.strong}>For {i.seller.name}</Text>
            <Text>Authorised signatory</Text>
          </View>
        </View>
        <Text
          style={s.footer}
          wrap={false}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${i.invoice_number}  |  Page ${pageNumber} of ${totalPages}`
          }
        />
      </Page>
    </Document>
  )
}
