import React from "react"
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Font,
} from "@react-pdf/renderer"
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
const s = StyleSheet.create({
  page: {
    backgroundColor: "#ffffff",
    padding: 34,
    paddingBottom: 55,
    fontFamily: "InvoiceSans",
    fontSize: 8.5,
    color: "#222b35",
    lineHeight: 1.5,
  },
  header: {
    borderBottom: "2 solid #264675",
    paddingBottom: 12,
    marginBottom: 14,
    flexDirection: "row",
    gap: 18,
  },
  seller: { flex: 1 },
  name: { fontSize: 14, fontWeight: 700, color: "#203b62", marginBottom: 5 },
  muted: { color: "#5f6b79" },
  small: { fontSize: 7.5, color: "#5f6b79" },
  invoiceTitle: {
    fontSize: 15,
    fontWeight: 700,
    color: "#203b62",
    marginBottom: 6,
  },
  meta: { flexDirection: "row", gap: 12, marginBottom: 14 },
  metaCell: { flex: 1 },
  label: {
    fontSize: 7,
    color: "#5f6b79",
    marginBottom: 3,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  strong: { fontWeight: 700 },
  addresses: { flexDirection: "row", gap: 16, marginBottom: 18 },
  address: { flex: 1, border: "0.6 solid #d9dee5", padding: 10 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#edf1f6",
    borderBottom: "0.7 solid #c8d1de",
    paddingVertical: 7,
    marginTop: 2,
    fontSize: 7.5,
    fontWeight: 700,
  },
  row: {
    flexDirection: "row",
    borderBottom: "0.5 solid #e0e4e9",
    paddingVertical: 9,
  },
  cell: { paddingHorizontal: 5 },
  right: { textAlign: "right" },
  desc: { fontSize: 8, color: "#5f6b79", marginTop: 3 },
  summary: { flexDirection: "row", gap: 24, marginTop: 18 },
  words: { flex: 1 },
  totals: { width: 205 },
  totalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    gap: 12,
  },
  grandTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTop: "1 solid #264675",
    marginTop: 5,
    paddingTop: 9,
    fontSize: 12,
    fontWeight: 700,
    color: "#203b62",
  },
  section: { marginTop: 16 },
  sign: { marginTop: 12, alignItems: "flex-end" },
  footer: {
    position: "absolute",
    top: 800,
    left: 34,
    fontSize: 7,
    color: "#5f6b79",
  },
})
const widths = ["5%", "36%", "12%", "11%", "8%", "13%", "15%"]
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
          <View style={s.seller}>
            <Text style={s.name}>{i.seller.name}</Text>
            <Text>{i.seller.address}</Text>
            <Text style={s.small}>
              {[i.seller.email, i.seller.phone].filter(Boolean).join("  |  ")}
            </Text>
            <Text style={{ marginTop: 4 }}>
              GSTIN: {i.seller.gstin} | State code: {i.seller.state_code}
            </Text>
          </View>
          <View style={{ width: 165, alignItems: "flex-end" }}>
            <Text style={s.invoiceTitle}>TAX INVOICE</Text>
            {i.preview && (
              <Text style={{ ...s.strong, color: "#a36514", marginBottom: 4 }}>
                PREVIEW - UNSAVED
              </Text>
            )}
            {i.cancelled_at && (
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#a3212f",
                  marginBottom: 4,
                }}
              >
                CANCELLED
              </Text>
            )}
            <Text style={s.strong}>{i.invoice_number}</Text>
            <Text>
              {i.invoice_date
                ? new Date(`${i.invoice_date}T00:00:00Z`).toLocaleDateString(
                    "en-GB",
                    {
                      timeZone: "UTC",
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    }
                  )
                : "Date not set"}
            </Text>
          </View>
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
          <View style={s.meta}>
            {[
              ["PO reference", i.po_reference],
              ["Vehicle number", i.vehicle_number],
              ["E-way bill number", i.eway_number],
            ].map(([label, value]) => (
              <View key={label} style={s.metaCell}>
                <Text style={s.label}>{label}</Text>
                <Text>{value || "-"}</Text>
              </View>
            ))}
          </View>
          <View style={s.addresses}>
            <AddressBlock label="Bill to" value={i.billing} />
            <AddressBlock label="Ship to" value={i.shipping} />
          </View>
        </View>
        <View style={s.tableHeader} fixed minPresenceAhead={50}>
          {[
            "No.",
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
                <Text>{currency(value!)}</Text>
              </View>
            ))}
            <View style={s.grandTotal}>
              <Text>Total</Text>
              <Text>{currency(i.total)}</Text>
            </View>
          </View>
        </View>
        {i.terms && (
          <View style={s.section}>
            <Text style={s.label} minPresenceAhead={20}>
              Terms
            </Text>
            <Text>{i.terms}</Text>
          </View>
        )}
        {i.notes && (
          <View style={s.section}>
            <Text style={s.label} minPresenceAhead={20}>
              Notes
            </Text>
            <Text>{i.notes}</Text>
          </View>
        )}
        {!i.cancelled_at && !i.preview && (
          <View style={s.sign} wrap={false}>
            <Text style={s.small}>For {i.seller.name}</Text>
            <Text style={{ marginTop: 16, fontSize: 8 }}>
              Authorised signatory
            </Text>
          </View>
        )}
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
