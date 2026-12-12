import { useQueryClient } from "@tanstack/react-query"
import { invoiceDetailQuery } from "./invoice-query"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import type { Invoice } from "@/lib/invoice"
import { useBusiness } from "@/features/workspace/workspace-shell"
import { previewInvoice } from "@/lib/pdf/preview"
import { pdfFilename } from "@/lib/pdf/format"

type Target = { id: string; invoice_number?: string }
type Preview = { url: string; filename: string; unsaved?: boolean }
export function downloadPdf(url: string, filename: string) {
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}
export function useInvoicePdf() {
  const client = useQueryClient()
  const business = useBusiness()
  const [preview, setPreview] = useState<Preview | null>(null),
    [loading, setLoading] = useState(false)
  const controller = useRef<AbortController | null>(null),
    currentUrl = useRef<string | null>(null)
  const close = useCallback(() => {
    controller.current?.abort()
    controller.current = null
    if (currentUrl.current) URL.revokeObjectURL(currentUrl.current)
    currentUrl.current = null
    setPreview(null)
    setLoading(false)
  }, [])
  useEffect(
    () => () => {
      controller.current?.abort()
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current)
    },
    []
  )
  async function generate(
    invoice: Target | Invoice,
    mode: "preview" | "download",
    unsaved = false
  ) {
    close()
    const request = new AbortController()
    controller.current = request
    setLoading(true)
    try {
      const { renderInvoicePdf } = await import("@/lib/pdf/browser")
      if (request.signal.aborted) return
      const document = unsaved
        ? previewInvoice(invoice, business)
        : await client.fetchQuery(invoiceDetailQuery(business.id, invoice.id))
      if (request.signal.aborted) return
      const blob = await renderInvoicePdf(document)
      if (request.signal.aborted) return
      const filename = unsaved
        ? "invoice-preview.pdf"
        : pdfFilename(document.invoice_number)
      const url = URL.createObjectURL(blob)
      currentUrl.current = url
      if (mode === "preview") setPreview({ url, filename, unsaved })
      else {
        downloadPdf(url, filename)
        toast.success("PDF downloaded")
      }
    } catch (error) {
      if (!request.signal.aborted) toast.error((error as Error).message)
    } finally {
      if (controller.current === request) setLoading(false)
    }
  }
  return {
    preview,
    loading,
    close,
    generate,
    previewDraft: (invoice: Invoice) => generate(invoice, "preview", true),
  }
}
