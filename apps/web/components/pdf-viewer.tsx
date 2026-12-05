"use client"
import { useEffect, useRef, useState } from "react"
import { Document, Page, pdfjs } from "react-pdf"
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
        You can still download this PDF using Save to device in the Save menu.
      </AlertDescription>
    </Alert>
  )
  return (
    <div ref={container}>
      <Document
        file={url}
        suspense={false}
        onLoadSuccess={({ numPages }) => setCount(numPages)}
        error={error}
        loading={<Skeleton className="h-96 w-full" />}
      >
        {width > 0 &&
          Array.from({ length: count }, (_, index) => (
            <Page
              key={index + 1}
              pageNumber={index + 1}
              width={width}
              renderAnnotationLayer={false}
              renderTextLayer={false}
              loading={<Skeleton className="h-96 w-full" />}
              error={error}
            />
          ))}
      </Document>
    </div>
  )
}
