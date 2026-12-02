"use client"
import { Download } from "lucide-react"
import dynamic from "next/dynamic"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@workspace/ui/components/dialog"
import { downloadPdf } from "@/hooks/use-invoice-pdf"
const PdfViewer = dynamic(() => import("./pdf-viewer"), {
  ssr: false,
  loading: () => <Skeleton className="min-h-0 w-full flex-1" />,
})

export function PdfPreview({
  preview,
  onClose,
}: {
  preview: { url: string; filename: string; unsaved?: boolean } | null
  onClose: () => void
}) {
  return (
    <Dialog
      open={Boolean(preview)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="flex h-[90svh] max-w-[calc(100vw-2rem)] flex-col sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Invoice PDF</DialogTitle>
          <DialogDescription>
            {preview?.unsaved
              ? "Unsaved preview. Close to save or download with validation."
              : preview?.filename}
          </DialogDescription>
        </DialogHeader>
        {preview && (
          <>
            <p className="text-xs text-muted-foreground">
              {preview?.unsaved
                ? "Missing details are allowed here. No invoice number is allocated and nothing is saved."
                : "If the preview is unavailable on your device, use Download PDF."}
            </p>
            <PdfViewer key={preview.url} url={preview.url} />
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close preview
          </Button>
          {!preview?.unsaved && (
            <Button
              onClick={() => {
                if (preview) downloadPdf(preview.url, preview.filename)
              }}
            >
              <Download data-icon="inline-start" />
              Download PDF
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
