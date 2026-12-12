import { queryOptions } from "@tanstack/react-query"
import type { Invoice } from "@/lib/invoice"
import type { PdfInvoice } from "@/lib/pdf/invoice-document"
import { supabase } from "@/lib/supabase"
import { keys } from "@/features/workspace/queries"

type SavedInvoice = PdfInvoice &
  Pick<Invoice, "version" | "financial_year" | "business_id"> & {
    customer_id: string | null
  }

export function invoiceDetailQuery(businessId: string, id: string) {
  return queryOptions({
    queryKey: keys.invoice(businessId, id),
    queryFn: async ({ signal }) => {
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          id
        )
      )
        throw new Error("Invoice not found.")
      const { data, error } = await supabase!
        .from("invoices")
        .select("*, invoice_items(*)")
        .eq("id", id)
        .eq("business_id", businessId)
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error("Invoice not found.")
      return data as SavedInvoice
    },
  })
}

export function toEditorInvoice(invoice: SavedInvoice): Invoice {
  return {
    ...invoice,
    customer_id: invoice.customer_id ?? "",
    transport: String(invoice.transport),
    total: Number(invoice.total),
    items: [...invoice.invoice_items]
      .sort((a, b) => a.position - b.position)
      .map((row) => ({
        ...row,
        quantity: String(row.quantity),
        unit_price: String(row.unit_price),
      })),
  }
}
