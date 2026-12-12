import type { ReactNode } from "react"
import { Link } from "react-router"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@workspace/ui/components/breadcrumb"
import { buttonVariants } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useBusiness } from "./workspace-shell"
import { SidebarToggle } from "./app-sidebar"
import { NoRecords } from "@/components/forms"

const links = {
  Invoices: "/invoices",
  Payments: "/payments",
  Purchases: "/purchases",
  Customers: "/customers",
  Settings: "/settings",
} as const

export function WorkspacePage({
  section,
  record,
  onSectionClick,
  title,
  actions,
  error,
  children,
}: {
  section: keyof typeof links
  record?: string
  onSectionClick?: () => void
  title: string
  actions?: ReactNode
  error?: string
  children: ReactNode
}) {
  const business = useBusiness()
  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background px-5 md:px-8 xl:px-10">
        <SidebarToggle />
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem className="min-w-0">
              <span className="truncate" title={business.name}>
                {business.name}
              </span>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {onSectionClick ? (
                <BreadcrumbLink
                  render={<button type="button" onClick={onSectionClick} />}
                >
                  {section}
                </BreadcrumbLink>
              ) : record ? (
                <BreadcrumbLink render={<Link to={links[section]} />}>
                  {section}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{section}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
            {record && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate" title={record}>
                    {record}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </header>
      <div className="flex min-w-0 flex-col gap-8 p-5 md:p-8 xl:px-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
            {title}
          </h1>
          {actions}
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Unable to complete this action</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {children}
      </div>
    </>
  )
}

export function RecordStatus({
  error,
  href,
}: {
  error: string
  href: "/invoices" | "/customers"
}) {
  if (error) {
    return (
      <NoRecords
        title="Unable to open this record"
        description={error}
        action={
          <Link to={href} className={buttonVariants()}>
            {href === "/invoices" ? "Back to invoices" : "Back to customers"}
          </Link>
        }
      />
    )
  }
  return (
    <div role="status" className="flex flex-col gap-4">
      <Skeleton className="h-64 w-full" />
      <p>Loading record…</p>
    </div>
  )
}
