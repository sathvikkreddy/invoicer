import test from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { renderInvoicePdf } from "./render"
import { GET } from "../../app/api/invoices/[id]/pdf/route"
import { amountInWords, pdfFilename } from "./format"
import type { PdfInvoice } from "./invoice-document"
import { mock } from "node:test"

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
test("PDF endpoint authenticates, enforces visibility and returns private PDF bytes", async () => {
  const params = Promise.resolve({ id: fixture.id })
  const request = () =>
    new Request("http://localhost/api/invoices/test/pdf", {
      headers: { Authorization: "Bearer test-token" },
    })
  assert.equal(
    (
      await GET(new Request("http://localhost/api/invoices/test/pdf"), {
        params,
      })
    ).status,
    401
  )
  assert.equal(
    (await GET(request(), { params: Promise.resolve({ id: "invalid" }) }))
      .status,
    404
  )
  let visible = true,
    valid = true,
    reads = 0
  const oldUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
    oldKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co"
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-key"
  const fetchMock = mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input))
      const headers = new Headers(init?.headers)
      assert.equal(headers.get("Authorization"), "Bearer test-token")
      if (url.pathname === "/auth/v1/user")
        return Response.json(
          valid
            ? { id: fixture.id, email: "owner@example.invalid" }
            : { message: "Invalid token" },
          { status: valid ? 200 : 401 }
        )
      assert.equal(url.pathname, "/rest/v1/invoices")
      assert.equal(url.searchParams.has("deleted_at"), false)
      assert.match(url.searchParams.get("select")!, /invoice_items/)
      reads++
      return Response.json(visible ? fixture : null)
    }
  )
  try {
    valid = false
    assert.equal((await GET(request(), { params })).status, 401)
    assert.equal(reads, 0)
    valid = true
    visible = false
    assert.equal((await GET(request(), { params })).status, 404)
    visible = true
    const result = await GET(request(), { params })
    assert.equal(result.status, 200)
    assert.equal(result.headers.get("Content-Type"), "application/pdf")
    assert.match(result.headers.get("Cache-Control")!, /no-store/)
    assert.match(
      result.headers.get("Content-Disposition")!,
      /SLNP-2026-27-1.pdf/
    )
    assert.equal(
      Buffer.from(await result.arrayBuffer())
        .subarray(0, 5)
        .toString(),
      "%PDF-"
    )
  } finally {
    fetchMock.mock.restore()
    if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
    else process.env.NEXT_PUBLIC_SUPABASE_URL = oldUrl
    if (oldKey === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = oldKey
  }
})
test("render single-page, multipage and very long description fixtures", async () => {
  const out = process.env.PDF_QA_DIR
  if (out) await mkdir(out, { recursive: true })
  for (const [name, invoice] of [
    ["single", fixture],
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
    const bytes = await renderInvoicePdf(invoice)
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-")
    assert.ok(bytes.length > 5000)
    if (out) await writeFile(`${out}/${name}.pdf`, bytes)
  }
})

test("unsaved preview accepts incomplete forms, verifies owner access, and never writes", async () => {
  const { POST } = await import("../../app/api/invoices/preview/pdf/route")
  const { previewInvoice } = await import("./preview")
  const incomplete = {
    invoice_date: "",
    items: [{ title: "", quantity: "invalid", unit_price: "" }],
  }
  const display = previewInvoice(incomplete, fixture.seller)
  assert.equal(display.preview, true)
  assert.equal(display.invoice_number, "Number assigned on save")
  assert.equal(display.invoice_date, "")
  assert.equal(display.total, "0.00")
  assert.equal(display.billing.name, "")
  const edited = previewInvoice(
    {
      ...fixture,
      items: [{ title: "Unsaved change", quantity: "2", unit_price: "10.25" }],
      transport: "5",
    },
    fixture.seller
  )
  assert.equal(edited.invoice_items[0]!.title, "Unsaved change")
  assert.equal(edited.subtotal, "20.50")
  assert.equal(edited.total, "29.20")
  const request = (body = incomplete) =>
    new Request("http://localhost/api/invoices/preview/pdf", {
      method: "POST",
      headers: { Authorization: "Bearer test-token" },
      body: JSON.stringify(body),
    })
  assert.equal(
    (
      await POST(
        new Request("http://localhost/api/invoices/preview/pdf", {
          method: "POST",
        })
      )
    ).status,
    401
  )
  const oldUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
    oldKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co"
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-key"
  let owner = true,
    valid = true
  const reads: string[] = []
  const fetchMock = mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      assert.equal(
        init?.method || "GET",
        "GET",
        "Preview must perform no database writes"
      )
      const url = new URL(String(input))
      if (url.pathname === "/auth/v1/user")
        return Response.json(
          valid ? { id: fixture.id } : { message: "Invalid token" },
          { status: valid ? 200 : 401 }
        )
      reads.push(url.pathname)
      assert.equal(
        url.pathname,
        "/rest/v1/business",
        "No invoice or sequence access for preview"
      )
      return Response.json(owner ? fixture.seller : null)
    }
  )
  try {
    valid = false
    assert.equal((await POST(request())).status, 401)
    assert.equal(reads.length, 0)
    valid = true
    owner = false
    assert.equal((await POST(request())).status, 403)
    owner = true
    const response = await POST(request())
    assert.equal(response.status, 200)
    assert.match(response.headers.get("Cache-Control")!, /no-store/)
    assert.equal(response.headers.get("Content-Type"), "application/pdf")
    const bytes = Buffer.from(await response.arrayBuffer())
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-")
    if (process.env.PDF_QA_DIR)
      await writeFile(`${process.env.PDF_QA_DIR}/blank-preview.pdf`, bytes)
  } finally {
    fetchMock.mock.restore()
    if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
    else process.env.NEXT_PUBLIC_SUPABASE_URL = oldUrl
    if (oldKey === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = oldKey
  }
})
