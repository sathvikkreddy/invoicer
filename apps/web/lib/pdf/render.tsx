import React from "react"
import path from "node:path"
import { Font, renderToBuffer } from "@react-pdf/renderer"
import { InvoiceDocument, type PdfInvoice } from "./invoice-document"

Font.register({
  family: "InvoiceSans",
  fonts: [
    {
      src: path.join(process.cwd(), "public/fonts/Invoice-Regular.ttf"),
      fontWeight: 400,
    },
    {
      src: path.join(process.cwd(), "public/fonts/Invoice-Bold.ttf"),
      fontWeight: 700,
    },
  ],
})
export async function renderInvoicePdf(invoice: PdfInvoice) {
  return renderToBuffer(<InvoiceDocument invoice={invoice} />)
}
