"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@workspace/ui/components/skeleton"

const PdfViewer = dynamic(() => import("./pdf-viewer"), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full" />,
})

export function PdfPreview({
  preview,
  loading,
}: {
  preview: { url: string; filename: string; unsaved?: boolean } | null
  loading: boolean
}) {
  if (loading) return <Skeleton className="h-[70svh] w-full" />
  if (!preview)
    return (
      <p role="status">
        The PDF preview could not be loaded. Switch to Form and back to Preview
        to try again.
      </p>
    )

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {preview.unsaved
          ? "Unsaved preview. Save your invoice to assign an invoice number."
          : preview.filename}
      </p>
      <PdfViewer key={preview.url} url={preview.url} />
    </div>
  )
}
