import test from "node:test"
import assert from "node:assert/strict"
import { renderInvoicePdf } from "./render"
import { previewInvoice } from "./preview"
import { amountInWords, pdfFilename } from "./format"
import type { PdfInvoice } from "./invoice-document"
import { resolve } from "node:path"
import { registerInvoiceFonts } from "./render"
registerInvoiceFonts(resolve("public/fonts") + "/")

const buyer = {
  name: "EXAMPLE ENGINEERING WORKS",
  address: "Plot 7 & 8, Balanagar, Hyderabad\nTelangana - 500018",
  gstin: "36ABCDE1234F1Z5",
  state_code: "36",
}
export const fixture: PdfInvoice = {
  id: "11111111-1111-4111-8111-111111111111",
  invoice_number: "SLNP/2026-27/1",
  invoice_date: "2026-12-01",
  seller: {
    name: "SAI LAKSHMI NARASIMHA PACKAGINGS",
    address: "21-690/7/A/1, Shivalayanagar, Suraram, IDA Jeedimetla, Hyderabad",
    gstin: "36CVWPK4641J1ZX",
    state_code: "36",
    email: "slnpackagings@gmail.com",
    phone: "9000780007",
  },
  billing: buyer,
  shipping: buyer,
  vehicle_number: "TS34T8398",
  po_reference: "PO-120 / 01 Dec 2026",
  eway_number: "",
  terms: "Immediately",
  notes: "Please quote the invoice number in your correspondence.",
  transport: "0",
  subtotal: "29400",
  cgst: "2646",
  sgst: "2646",
  igst: "0",
  total: "34692",
  invoice_items: [
    {
      position: 1,
      title: "HDPE PP WOVEN SACKS",
      description: "Plain Bags\nSize 12 x 90\n100 Bags x 6 Bundles",
      hsn: "39239090",
      quantity: "600",
      unit: "Nos",
      unit_price: "24.25",
      amount: "14550",
    },
    {
      position: 2,
      title: "HDPE PP WOVEN SACKS",
      description:
        "Printed Bags (BALAJI ENG - SRM GATES)\nSize 12 x 90\n100 Bags x 6 Bundles",
      hsn: "39239090",
      quantity: "600",
      unit: "Nos",
      unit_price: "24.75",
      amount: "14850",
    },
  ],
}
test("Indian amount words and safe filenames", () => {
  assert.equal(
    amountInWords("34692.05"),
    "Rupees Thirty Four Thousand Six Hundred Ninety Two and Five Paise Only"
  )
  assert.equal(amountInWords("0"), "Rupees Zero Only")
  assert.equal(
    amountInWords("10000000.99"),
    "Rupees One Crore and Ninety Nine Paise Only"
  )
  assert.equal(pdfFilename("SLNP/2026-27/1"), "SLNP-2026-27-1.pdf")
})
test("render single-page, multipage and very long description fixtures", async () => {
  for (const [name, invoice] of [
    ["single", fixture],
    ["blank", previewInvoice({}, fixture.seller)],
    [
      "cancelled",
      {
        ...fixture,
        cancelled_at: "2026-12-01T10:00:00Z",
        cancellation_reason: "Order cancelled by customer",
      },
    ],
    [
      "multipage",
      {
        ...fixture,
        subtotal: "654750",
        cgst: "58927.50",
        sgst: "58927.50",
        total: "772605",
        invoice_items: Array.from({ length: 45 }, (_, n) => ({
          ...fixture.invoice_items[0]!,
          position: n + 1,
          title: `ITEM ${n + 1} - WOVEN SACKS`,
        })),
      },
    ],
    [
      "long-description",
      {
        ...fixture,
        subtotal: "14550",
        cgst: "1309.50",
        sgst: "1309.50",
        total: "17169",
        invoice_items: [
          {
            ...fixture.invoice_items[0]!,
            description:
              "Packing specification and manufacturing details. ".repeat(240) +
              "END OF DESCRIPTION",
          },
        ],
      },
    ],
  ] as [string, PdfInvoice][]) {
    const blob = await renderInvoicePdf(invoice)
    assert.equal(blob.type, "application/pdf")
    const bytes = Buffer.from(await blob.arrayBuffer())
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-")
    assert.ok(bytes.length > 5000)
    if (name === "multipage")
      assert.match(bytes.toString("latin1"), /\/Count [2-9]\d*\b/)
  }
})
