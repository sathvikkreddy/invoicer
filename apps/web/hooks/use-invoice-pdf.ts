"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import type { Invoice } from "@/lib/invoice"
import { supabase } from "@/lib/supabase"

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
      const { data } = await supabase!.auth.getSession()
      if (!data.session) throw new Error("Sign in to download invoices.")
      const response = await fetch(
        unsaved
          ? "/api/invoices/preview/pdf"
          : `/api/invoices/${invoice.id}/pdf`,
        {
          method: unsaved ? "POST" : "GET",
          body: unsaved ? JSON.stringify(invoice) : undefined,
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            ...(unsaved ? { "Content-Type": "application/json" } : {}),
          },
          signal: request.signal,
          cache: "no-store",
        }
      )
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || "Unable to generate PDF.")
      }
      const blob = await response.blob()
      if (request.signal.aborted) return
      const filename =
        response.headers
          .get("Content-Disposition")
          ?.match(/filename="([^"]+)"/)?.[1] || "invoice.pdf"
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
