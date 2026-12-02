"use client"
import { useEffect, useRef, useState } from "react"
import { Document, Page, pdfjs } from "react-pdf"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from "@workspace/ui/components/alert"
import { Skeleton } from "@workspace/ui/components/skeleton"

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString()

export default function PdfViewer({ url }: { url: string }) {
  const container = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0),
    [page, setPage] = useState(1),
    [count, setCount] = useState(0)
  useEffect(() => {
    const node = container.current
    if (!node) return
    const observer = new ResizeObserver((entries) =>
      setWidth(Math.floor(entries[0]!.contentRect.width))
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const error = (
    <Alert variant="destructive">
      <AlertTitle>Preview unavailable</AlertTitle>
      <AlertDescription>
        You can still download this PDF using the button below.
      </AlertDescription>
    </Alert>
  )
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center justify-center gap-4">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous PDF page"
          disabled={page <= 1}
          onClick={() => setPage((p) => p - 1)}
        >
          <ChevronLeft />
        </Button>
        <p role="status" className="text-sm tabular-nums">
          Page {page} of {count || "…"}
        </p>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next PDF page"
          disabled={!count || page >= count}
          onClick={() => setPage((p) => p + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-md border bg-muted p-2 sm:p-4">
        <div ref={container}>
          <Document
            file={url}
            suspense={false}
            onLoadSuccess={({ numPages }) => setCount(numPages)}
            error={error}
            loading={<Skeleton className="h-96 w-full" />}
          >
            {width > 0 && (
              <Page
                pageNumber={page}
                width={width}
                renderAnnotationLayer={false}
                renderTextLayer={false}
                loading={<Skeleton className="h-96 w-full" />}
                error={error}
              />
            )}
          </Document>
        </div>
      </div>
    </div>
  )
}
