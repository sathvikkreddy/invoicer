import { Font, pdf } from "@react-pdf/renderer"
import { InvoiceDocument, type PdfInvoice } from "./invoice-document"

export function registerInvoiceFonts(directory: string) {
  Font.register({
    family: "InvoiceSans",
    fonts: [
      { src: directory + "Invoice-Regular.ttf", fontWeight: 400 },
      { src: directory + "Invoice-Bold.ttf", fontWeight: 700 },
    ],
  })
}

export function renderInvoicePdf(invoice: PdfInvoice) {
  return pdf(<InvoiceDocument invoice={invoice} />).toBlob()
}
