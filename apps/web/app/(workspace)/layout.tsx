import { Suspense } from "react"
import { Invoicer } from "@/components/invoicer"

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      {children}
      <Suspense fallback={<p className="p-10">Loading your workspace…</p>}>
        <Invoicer />
      </Suspense>
    </>
  )
}
