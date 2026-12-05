"use client"
import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SidebarInset, SidebarProvider } from "@workspace/ui/components/sidebar"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { AppSidebar, SidebarToggle } from "./app-sidebar"
import { AuthScreen } from "./auth-screen"
import type { User } from "@supabase/supabase-js"
import {
  ChevronDown,
  IndianRupee,
  Copy,
  FileText,
  Plus,
  Ban,
  Users,
  Download,
} from "lucide-react"
import { toast } from "sonner"
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@workspace/ui/components/tabs"
import {
  ButtonGroup,
  ButtonGroupSeparator,
} from "@workspace/ui/components/button-group"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@workspace/ui/components/dropdown-menu"
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbLink,
} from "@workspace/ui/components/breadcrumb"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@workspace/ui/components/card"
import { Field, FieldGroup, FieldLabel } from "@workspace/ui/components/field"
import { SelectInput } from "./select-input"
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from "@workspace/ui/components/alert"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@workspace/ui/components/alert-dialog"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Toaster } from "@workspace/ui/components/sonner"
import { supabase } from "@/lib/supabase"
import {
  emptyAddress,
  emptyDefaults,
  type InvoiceDefaults,
  newInvoice,
  today,
  money,
  type Business,
  type Customer,
  type Invoice,
} from "@/lib/invoice"
import {
  AddressFields,
  FormField,
  FormSelect,
  Section,
  NoRecords,
} from "./forms"
import { RecordTable, TableAction } from "./record-table"
import { InvoiceEditor } from "./invoice-editor"
import { useInvoicePdf } from "@/hooks/use-invoice-pdf"
import Decimal from "decimal.js"
import { TablePagination, useTablePagination } from "./table-pagination"
import { PdfPreview } from "./pdf-preview"
import { ValidatedForm } from "./validated-form"
import {
  settingsSchema,
  customerSchema,
  cancellationSchema,
} from "@/lib/validation"

export function Invoicer() {
  const pdf = useInvoicePdf()
  const router = useRouter(),
    pathname = usePathname(),
    searchParams = useSearchParams()
  const page = pathname.split("/")[1] || "invoices"
  const recordId = pathname.split("/")[2]
  const duplicateId =
    page === "invoices" && recordId === "new"
      ? searchParams.get("duplicate")
      : null
  const routeKey = pathname + (duplicateId ? `?duplicate=${duplicateId}` : "")
  const acceptedRoute = useRef("")
  const dirtyRef = useRef(false)
  const restoreRoute = useRef<string | null>(null)
  const [loadedRoute, setLoadedRoute] = useState("")
  const [routeError, setRouteError] = useState("")
  const [customerQuery, setCustomerQuery] = useState("")
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [authorized, setAuthorized] = useState(false),
    [loading, setLoading] = useState(false)
  const [error, setError] = useState(""),
    [business, setBusiness] = useState<Business | null>(null)
  const [defaults, setDefaults] = useState<InvoiceDefaults>(emptyDefaults)
  const workspaceReady = Boolean(business)
  const [customers, setCustomers] = useState<Customer[]>([]),
    [invoices, setInvoices] = useState<Invoice[]>([])
  const [editor, setEditor] = useState<Invoice | null>(null),
    [customer, setCustomer] = useState<Customer | null>(null)
  const [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false),
    [query, setQuery] = useState(""),
    [filterCustomer, setFilterCustomer] = useState("")
  const [invoiceTab, setInvoiceTab] = useState("form")
  const downloadSubmitter = useRef<HTMLButtonElement>(null)
  const [cancellationReason, setCancellationReason] = useState("")
  const [cancelTarget, setCancelTarget] = useState<Invoice | null>(null)
  useEffect(() => {
    pdf.close()
  }, [user?.id, pdf.close])
  useEffect(() => {
    if (!supabase) {
      setReady(true)
      return
    }
    void supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  async function refresh() {
    const [b, c, i, d] = await Promise.all([
      supabase!.from("business").select("*").single(),
      supabase!.from("customers").select("*").order("name"),
      supabase!
        .from("invoices")
        .select("*")
        .order("invoice_date", { ascending: false })
        .limit(1000),
      supabase!
        .from("invoice_defaults")
        .select("notes,vehicle_number,item_title,item_hsn,item_unit")
        .single(),
    ])
    if (b.error || c.error || i.error || d.error)
      throw new Error(
        b.error?.message ||
          c.error?.message ||
          i.error?.message ||
          d.error?.message
      )
    setDefaults(d.data as InvoiceDefaults)
    setBusiness(b.data)
    setCustomers(c.data as Customer[])
    setInvoices(i.data as Invoice[])
  }
  useEffect(() => {
    let active = true
    if (!user || !supabase) {
      setAuthorized(false)
      setBusiness(null)
      setInvoices([])
      setCustomers([])
      setEditor(null)
      setCustomer(null)
      setDirty(false)
      return
    }
    setLoading(true)
    setError("")
    void (async () => {
      try {
        const { data, error } = await supabase!
          .from("app_owner")
          .select("user_id")
          .maybeSingle()
        if (error) throw error
        if (!active) return
        setAuthorized(Boolean(data))
        if (data) await refresh()
      } catch (e) {
        if (active) setError((e as Error).message)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  function navigate(target: string) {
    const href = target.startsWith("/") ? target : `/${target}`
    if (dirty && !window.confirm("Discard your unsaved changes?")) return false
    pdf.close()
    dirtyRef.current = false
    router.push(href)
    setDirty(false)
    setError("")
    if (page === "settings" && dirty) void refresh()
    return true
  }
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError("")
    try {
      await action()
    } catch (e) {
      const message = (e as Error).message || "Something went wrong"
      setError(message)
      toast.error(message)
    } finally {
      setBusy(false)
    }
  }
  // The shared layout stays mounted; the URL selects and loads the current record.
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])
  useEffect(() => {
    if (!authorized || !user || !workspaceReady) {
      acceptedRoute.current = ""
      setLoadedRoute("")
      return
    }
    if (restoreRoute.current === routeKey) {
      restoreRoute.current = null
      return
    }
    const reloadBusiness =
      acceptedRoute.current === "/settings" && dirtyRef.current
    if (dirtyRef.current && !window.confirm("Discard your unsaved changes?")) {
      restoreRoute.current = acceptedRoute.current
      router.replace(acceptedRoute.current)
      return
    }
    acceptedRoute.current = routeKey
    dirtyRef.current = false
    setDirty(false)
    setEditor(null)
    setCustomer(null)
    setError("")
    setRouteError("")
    setInvoiceTab("form")
    pdf.close()
    let active = true
    void (async () => {
      try {
        if (reloadBusiness) await refresh()
        if (page === "invoices" && recordId) {
          if (recordId === "new" && !duplicateId) {
            if (active) setEditor(newInvoice(defaults))
          } else {
            const invoice = await loadInvoice(duplicateId || recordId)
            if (active) {
              setEditor(
                duplicateId
                  ? {
                      ...invoice,
                      id: crypto.randomUUID(),
                      invoice_number: undefined,
                      version: undefined,
                      invoice_date: today(),
                      seller: undefined,
                      financial_year: undefined,
                      cancelled_at: null,
                      cancellation_reason: "",
                      legacy_source: undefined,
                    }
                  : invoice
              )
              setDirty(Boolean(duplicateId))
            }
          }
        } else if (page === "customers" && recordId) {
          if (recordId === "new") {
            if (active)
              setCustomer({
                ...emptyAddress(),
                id: "",
                shipping: emptyAddress(),
                terms: "",
              })
          } else {
            if (
              !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                recordId
              )
            )
              throw new Error("Customer not found.")
            const { data, error } = await supabase!
              .from("customers")
              .select("*")
              .eq("id", recordId)
              .maybeSingle()
            if (error) throw error
            if (!data) throw new Error("Customer not found.")
            if (active) setCustomer(data as Customer)
          }
        }
      } catch (error) {
        if (active) setRouteError((error as Error).message)
      } finally {
        if (active) setLoadedRoute(routeKey)
      }
    })()
    return () => {
      active = false
    }
  }, [routeKey, authorized, user?.id, workspaceReady]) // eslint-disable-line react-hooks/exhaustive-deps
  async function loadInvoice(id: string): Promise<Invoice> {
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
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error("Invoice not found.")
    return {
      ...data,
      customer_id: data.customer_id ?? "",
      transport: String(data.transport),
      items: data.invoice_items
        .sort(
          (a: { position: number }, b: { position: number }) =>
            a.position - b.position
        )
        .map(
          (item: {
            quantity: string | number
            unit_price: string | number
          }) => ({
            ...item,
            quantity: String(item.quantity),
            unit_price: String(item.unit_price),
          })
        ),
    } as Invoice
  }
  function openInvoice(invoice: Invoice, duplicate = false) {
    navigate(
      duplicate
        ? `/invoices/new?duplicate=${invoice.id}`
        : `/invoices/${invoice.id}`
    )
  }
  async function saveInvoice(target: Invoice, event: React.FormEvent) {
    event.preventDefault()
    const download =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
        "data-pdf-action"
      ) === "download"
    await run(async () => {
      if (
        target.cancelled_at ||
        (download && !dirty && target.invoice_number)
      ) {
        if (download) await pdf.generate(target, "download")
        return
      }
      const { error } = await supabase!.rpc("save_invoice", { p: target })
      if (error) throw error
      const saved = await loadInvoice(target.id)
      await refresh()
      setEditor(saved)
      dirtyRef.current = false
      setDirty(false)
      toast.success("Invoice saved")
      if (download) await pdf.generate(saved, "download")
      router.replace(`/invoices/${saved.id}`)
    })
  }
  const shown = invoices.filter(
    (i) =>
      `${i.invoice_number} ${i.billing.name}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!filterCustomer || i.customer_id === filterCustomer)
  )
  const shownCustomers = customers.filter((c) =>
    `${c.name} ${c.gstin}`.toLowerCase().includes(customerQuery.toLowerCase())
  )
  const customerPagination = useTablePagination(shownCustomers, customerQuery)
  const invoicePagination = useTablePagination(
    shown,
    JSON.stringify([query, filterCustomer])
  )
  const sumInvoices = (rows: Invoice[]) =>
    money(
      rows
        .reduce((sum, row) => sum.plus(row.total || 0), new Decimal(0))
        .toNumber()
    )
  const notification = error && (
    <Alert variant="destructive">
      <AlertTitle>Unable to complete this action</AlertTitle>
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  )
  if (!ready || loading)
    return (
      <main className="mx-auto flex max-w-5xl flex-col gap-6 p-10">
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-64 w-full" />
        <p className="text-sm text-muted-foreground">Loading your workspace…</p>
      </main>
    )
  if (!user || !authorized || !business)
    return (
      <AuthScreen
        email={user?.email}
        configured={Boolean(supabase)}
        error={error}
        busy={busy}
        onSignOut={() => {
          void supabase!.auth.signOut()
        }}
        onLogin={() =>
          void run(async () => {
            const { error } = await supabase!.auth.signInWithOAuth({
              provider: "google",
              options: {
                redirectTo: window.location.origin,
                queryParams: { prompt: "select_account" },
              },
            })
            if (error) throw error
          })
        }
      />
    )
  return (
    <div className="min-h-svh bg-background">
      <Toaster />
      <TooltipProvider>
        <SidebarProvider
          style={{ "--sidebar-width": "14rem" } as React.CSSProperties}
        >
          <AppSidebar
            page={page}
            email={user.email}
            onNavigate={navigate}
            onSignOut={() => {
              if (!dirty || window.confirm("Discard changes and sign out?"))
                void supabase!.auth.signOut()
            }}
          />
          <SidebarInset className="min-w-0">
            <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background px-5 md:px-8 xl:px-10">
              <SidebarToggle />
              <Breadcrumb>
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <span>Workspace</span>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {recordId ? (
                      <BreadcrumbLink
                        render={
                          <button
                            type="button"
                            onClick={() => navigate(page)}
                          />
                        }
                      >
                        {page === "customers" ? "Customers" : "Invoices"}
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage>
                        {page === "settings"
                          ? "Settings"
                          : page === "customers"
                            ? "Customers"
                            : "Invoices"}
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                  {recordId && (
                    <>
                      <BreadcrumbSeparator />
                      <BreadcrumbItem>
                        <BreadcrumbPage>
                          {recordId === "new" ? "New" : "Edit"}
                        </BreadcrumbPage>
                      </BreadcrumbItem>
                    </>
                  )}
                </BreadcrumbList>
              </Breadcrumb>
            </header>
            <div className="flex min-w-0 flex-col gap-8 p-5 md:p-8 xl:px-10">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                    {editor
                      ? editor.invoice_number || "New invoice"
                      : customer
                        ? customer.id
                          ? "Edit customer"
                          : "New customer"
                        : page === "invoices"
                          ? "Invoices"
                          : page === "customers"
                            ? "Customers"
                            : "Business settings"}
                  </h1>
                </div>
                {!editor && !customer && page !== "settings" && (
                  <Button onClick={() => navigate(`/${page}/new`)}>
                    <Plus data-icon="inline-start" />
                    {page === "invoices" ? "New invoice" : "Add customer"}
                  </Button>
                )}
                {editor && (
                  <DropdownMenu>
                    <ButtonGroup aria-label="Save invoice">
                      <Button
                        type="submit"
                        form="invoice-editor"
                        onClick={() => setInvoiceTab("form")}
                        disabled={
                          busy || pdf.loading || Boolean(editor.cancelled_at)
                        }
                      >
                        {busy ? "Saving…" : "Save"}
                      </Button>
                      <ButtonGroupSeparator />
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            size="icon"
                            aria-label="More save options"
                            disabled={busy || pdf.loading}
                          />
                        }
                      >
                        <ChevronDown />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            onClick={() => {
                              if (editor.cancelled_at)
                                void pdf.generate(editor, "download")
                              else {
                                setInvoiceTab("form")
                                downloadSubmitter.current?.form?.requestSubmit(
                                  downloadSubmitter.current
                                )
                              }
                            }}
                          >
                            <Download /> Save to device
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </ButtonGroup>
                  </DropdownMenu>
                )}
              </div>
              {notification}
              {editor?.cancelled_at && (
                <Alert>
                  <AlertTitle>Cancelled invoice · read-only</AlertTitle>
                  <AlertDescription>
                    {!editor.legacy_source?.cancellation_date_unknown &&
                      `Cancelled on ${new Date(editor.cancelled_at).toLocaleDateString("en-IN")}. `}
                    Reason: {editor.cancellation_reason}. This invoice number
                    remains reserved.
                  </AlertDescription>
                </Alert>
              )}
              {pdf.loading && (
                <p role="status" className="text-sm text-muted-foreground">
                  Preparing your PDF…
                </p>
              )}
              {loadedRoute !== routeKey ? (
                <div role="status" className="flex flex-col gap-4">
                  <Skeleton className="h-64 w-full" />
                  <p>Loading record…</p>
                </div>
              ) : routeError ? (
                <NoRecords
                  title="Unable to open this record"
                  description={routeError}
                  action={
                    <Button onClick={() => navigate(page)}>
                      Back to {page}
                    </Button>
                  }
                />
              ) : editor ? (
                <Tabs
                  value={invoiceTab}
                  onValueChange={(value) => {
                    setInvoiceTab(value as string)
                    if (value === "preview")
                      void (editor.invoice_number && !dirty
                        ? pdf.generate(editor, "preview")
                        : pdf.previewDraft(editor))
                  }}
                  className="gap-6"
                >
                  <TabsList variant="line" aria-label="Invoice view">
                    <TabsTrigger value="form">Form</TabsTrigger>
                    <TabsTrigger value="preview">Preview</TabsTrigger>
                  </TabsList>
                  <TabsContent value="form" keepMounted>
                    <InvoiceEditor
                      key={`${editor.id}:${editor.version || 0}`}
                      invoice={editor}
                      customers={customers}
                      business={business}
                      defaults={defaults}
                      busy={busy}
                      onChange={(v) => {
                        setEditor(v)
                        setDirty(true)
                      }}
                      onSave={saveInvoice}
                    />
                  </TabsContent>
                  <TabsContent value="preview">
                    <PdfPreview preview={pdf.preview} loading={pdf.loading} />
                  </TabsContent>
                  <button
                    ref={downloadSubmitter}
                    type="submit"
                    form="invoice-editor"
                    data-pdf-action="download"
                    hidden
                  />
                </Tabs>
              ) : customer ? (
                <ValidatedForm
                  key={`customer:${customer.id}`}
                  schema={customerSchema}
                  values={customer}
                  onSubmit={async (validated) => {
                    await run(async () => {
                      const { id, ...values } = validated
                      const result = id
                        ? await supabase!
                            .from("customers")
                            .update(values)
                            .eq("id", id)
                        : await supabase!.from("customers").insert(values)
                      if (result.error) throw result.error
                      await refresh()
                      dirtyRef.current = false
                      setDirty(false)
                      router.push("/customers")
                      toast.success("Customer saved")
                    })
                  }}
                >
                  <fieldset disabled={busy} className="flex flex-col gap-6">
                    <div className="grid gap-6 lg:grid-cols-2">
                      <Section title="Billing details">
                        <AddressFields
                          name=""
                          prefix="Customer"
                          gstinRequired
                          value={customer}
                          onChange={(v) => {
                            setCustomer({ ...customer, ...v })
                            setDirty(true)
                          }}
                        />
                      </Section>
                      <Section title="Default shipping details">
                        <Button
                          type="button"
                          variant="outline"
                          className="mb-4"
                          onClick={() => {
                            setCustomer({
                              ...customer,
                              shipping: {
                                name: customer.name,
                                gstin: customer.gstin,
                                address: customer.address,
                                state_code: customer.state_code,
                              },
                            })
                            setDirty(true)
                          }}
                        >
                          Copy billing details
                        </Button>
                        <AddressFields
                          name="shipping"
                          prefix="Shipping"
                          value={{ ...emptyAddress(), ...customer.shipping }}
                          onChange={(v) => {
                            setCustomer({ ...customer, shipping: v })
                            setDirty(true)
                          }}
                        />
                      </Section>
                    </div>
                    <Section title="Invoice defaults">
                      <FieldGroup>
                        <FormField
                          name="terms"
                          label="Default terms"
                          value={customer.terms}
                          onChange={(v) => {
                            setCustomer({ ...customer, terms: v })
                            setDirty(true)
                          }}
                        />
                      </FieldGroup>
                    </Section>
                    <Button type="submit" className="self-end" disabled={busy}>
                      {busy ? "Saving…" : "Save customer"}
                    </Button>
                  </fieldset>
                </ValidatedForm>
              ) : page === "settings" ? (
                <ValidatedForm
                  schema={settingsSchema}
                  values={{ ...business, invoice_defaults: defaults }}
                  onSubmit={async (validated) => {
                    await run(async () => {
                      const { invoice_defaults, ...seller } = validated
                      const { error } = await supabase!.rpc(
                        "save_business_settings",
                        { p_business: seller, p_defaults: invoice_defaults }
                      )
                      if (error) throw error
                      setBusiness(seller)
                      setDefaults(invoice_defaults)
                      setDirty(false)
                      toast.success("Settings saved")
                    })
                  }}
                >
                  <fieldset
                    disabled={busy}
                    className="flex max-w-2xl flex-col gap-6"
                  >
                    <Section
                      title="Seller details"
                      description="New invoices use these details. Existing invoices keep their saved details."
                    >
                      <AddressFields
                        name=""
                        prefix="Business"
                        gstinRequired
                        value={business}
                        onChange={(v) => {
                          setBusiness({ ...business, ...v })
                          setDirty(true)
                        }}
                      />
                      <FieldGroup className="mt-6">
                        <FormField
                          name="email"
                          label="Email"
                          type="email"
                          value={business.email}
                          onChange={(v) => {
                            setBusiness({ ...business, email: v })
                            setDirty(true)
                          }}
                        />
                        <FormField
                          name="phone"
                          label="Phone"
                          value={business.phone}
                          onChange={(v) => {
                            setBusiness({ ...business, phone: v })
                            setDirty(true)
                          }}
                        />
                      </FieldGroup>
                    </Section>
                    <Section
                      title="Invoice defaults"
                      description="Prefill new invoices and added items. You can change these values on each invoice."
                    >
                      <FieldGroup>
                        {(
                          [
                            ["notes", "Default notes"],
                            ["vehicle_number", "Default vehicle number"],
                            ["item_title", "Default item title"],
                            ["item_hsn", "Default item HSN"],
                          ] as const
                        ).map(([key, label]) => (
                          <FormField
                            key={key}
                            name={`invoice_defaults.${key}`}
                            label={label}
                            value={defaults[key]}
                            multiline={key === "notes"}
                            onChange={(value) => {
                              setDefaults({ ...defaults, [key]: value })
                              setDirty(true)
                            }}
                          />
                        ))}
                        <FormSelect
                          name="invoice_defaults.item_unit"
                          id="default-item-unit"
                          label="Default item units"
                          value={defaults.item_unit}
                          onChange={(value) => {
                            setDefaults({ ...defaults, item_unit: value })
                            setDirty(true)
                          }}
                          options={[
                            { value: "Nos", label: "Nos (pieces)" },
                            { value: "Kgs", label: "Kgs (kilograms)" },
                          ]}
                        />
                      </FieldGroup>
                    </Section>
                    <Section
                      title="Invoice numbering"
                      description="SLNP/YYYY-YY/number · Restarts on April 1"
                    >
                      <p className="text-sm text-muted-foreground">
                        Numbers are assigned automatically on first save and are
                        never reused.
                      </p>
                    </Section>
                    <Button type="submit" className="self-end" disabled={busy}>
                      {busy ? "Saving…" : "Save settings"}
                    </Button>
                  </fieldset>
                </ValidatedForm>
              ) : page === "customers" ? (
                <Section
                  title="Customer directory"
                  description={`${customers.length} customers`}
                >
                  <RecordTable
                    label="Customers"
                    search={
                      <FieldGroup className="w-full sm:w-64">
                        <FormField
                          label="Find a customer"
                          value={customerQuery}
                          onChange={setCustomerQuery}
                          placeholder="Search by name or GSTIN"
                        />
                      </FieldGroup>
                    }
                    rows={customerPagination.rows}
                    footerLabel={`${shownCustomers.length} customers`}
                    onOpen={(c) => navigate(`/customers/${c.id}`)}
                    rowLabel={(c) => `Open customer ${c.name}`}
                    disabled={busy}
                    columns={[
                      { id: "name", label: "Name", render: (c) => c.name },
                      {
                        id: "gstin",
                        label: "GSTIN",
                        render: (c) => c.gstin || "—",
                      },
                      {
                        id: "state",
                        label: "State code",
                        render: (c) => c.state_code,
                      },
                      {
                        id: "actions",
                        label: "Actions",
                        align: "right",
                        render: (c) => (
                          <TableAction label="Edit customer">
                            <Button
                              variant="ghost"
                              disabled={busy}
                              onClick={() => navigate(`/customers/${c.id}`)}
                            >
                              Edit
                            </Button>
                          </TableAction>
                        ),
                      },
                    ]}
                  />
                  <TablePagination
                    pagination={customerPagination}
                    label="Customers"
                  />
                  {!customers.length && (
                    <NoRecords
                      title="No customers yet"
                      description="Add a customer to create invoices."
                    />
                  )}
                </Section>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {[
                      {
                        label: "Total invoice value",
                        value: money(
                          invoices
                            .filter((i) => !i.cancelled_at)
                            .reduce((sum, i) => sum + Number(i.total), 0)
                        ),
                        detail: "Excludes cancelled invoices",
                        icon: IndianRupee,
                      },
                      {
                        label: "Invoices",
                        value: String(invoices.length).padStart(2, "0"),
                        icon: FileText,
                      },
                      {
                        label: "Customers",
                        value: String(customers.length).padStart(2, "0"),
                        icon: Users,
                      },
                    ].map(({ label, value, detail, icon: Icon }) => (
                      <Card key={label}>
                        <CardHeader>
                          <div className="flex items-center justify-between gap-3">
                            <CardDescription>{label}</CardDescription>
                            <Icon className="size-4 text-muted-foreground" />
                          </div>
                        </CardHeader>
                        <CardContent>
                          <p className="text-3xl font-semibold tracking-tight tabular-nums">
                            {value}
                          </p>
                          {detail && (
                            <p className="mt-2 text-xs text-muted-foreground">
                              {detail}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                  <Section title="All invoices">
                    <RecordTable
                      label="Invoices"
                      search={
                        <FieldGroup className="w-full sm:w-64">
                          <FormField
                            label="Search invoices"
                            value={query}
                            onChange={setQuery}
                            placeholder="Number or customer"
                          />
                        </FieldGroup>
                      }
                      filters={
                        <>
                          <Field className="w-full sm:w-52">
                            <FieldLabel htmlFor="filter-customer">
                              Customer
                            </FieldLabel>
                            <SelectInput
                              id="filter-customer"
                              value={filterCustomer}
                              onChange={setFilterCustomer}
                              options={[
                                { value: "", label: "All customers" },
                                ...customers.map((c) => ({
                                  value: c.id,
                                  label: c.name,
                                })),
                              ]}
                            />
                          </Field>
                          {(query || filterCustomer) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setQuery("")
                                setFilterCustomer("")
                              }}
                            >
                              Clear filters
                            </Button>
                          )}
                        </>
                      }
                      rows={invoicePagination.rows}
                      footerLabel="Page total"
                      onOpen={(i) => openInvoice(i)}
                      rowLabel={(i) => `Open invoice ${i.invoice_number}`}
                      disabled={busy}
                      columns={[
                        {
                          id: "number",
                          label: "Invoice",
                          render: (i) => i.invoice_number,
                        },
                        {
                          id: "date",
                          label: "Date",
                          render: (i) => i.invoice_date,
                        },
                        {
                          id: "customer",
                          label: "Customer",
                          render: (i) => i.billing.name,
                        },
                        {
                          id: "status",
                          label: "Status",
                          render: (i) => (
                            <Badge
                              variant={i.cancelled_at ? "secondary" : "outline"}
                            >
                              {i.cancelled_at ? "Cancelled" : "Active"}
                            </Badge>
                          ),
                        },
                        {
                          id: "amount",
                          label: "Amount",
                          align: "right",
                          render: (i) => money(i.total!),
                          footer: sumInvoices(invoicePagination.rows),
                        },
                        {
                          id: "actions",
                          label: "Actions",
                          align: "right",
                          render: (i) => (
                            <div className="flex justify-end gap-1">
                              <TableAction label="Download PDF">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Download PDF ${i.invoice_number}`}
                                  disabled={busy || pdf.loading}
                                  onClick={() =>
                                    void pdf.generate(i, "download")
                                  }
                                >
                                  <Download />
                                </Button>
                              </TableAction>
                              <TableAction label="Duplicate invoice">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Duplicate ${i.invoice_number}`}
                                  disabled={busy}
                                  onClick={() => openInvoice(i, true)}
                                >
                                  <Copy />
                                </Button>
                              </TableAction>
                              <TableAction
                                label={
                                  i.cancelled_at
                                    ? "Invoice already cancelled"
                                    : "Cancel invoice"
                                }
                              >
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Cancel ${i.invoice_number}`}
                                  disabled={busy || Boolean(i.cancelled_at)}
                                  onClick={() => {
                                    setCancelTarget(i)
                                    setCancellationReason("")
                                    setError("")
                                  }}
                                >
                                  <Ban />
                                </Button>
                              </TableAction>
                            </div>
                          ),
                        },
                      ]}
                    />
                    <TablePagination
                      pagination={invoicePagination}
                      label="Invoices"
                    />
                  </Section>
                </>
              )}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
      <AlertDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open && !busy) setCancelTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Cancel {cancelTarget?.invoice_number}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This keeps the invoice and reserves its number permanently.
              Cancelled invoices are read-only and excluded from active totals.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ValidatedForm
            key={cancelTarget?.id || "cancel"}
            schema={cancellationSchema}
            values={{ reason: cancellationReason }}
            className="flex flex-col gap-4"
            onSubmit={async ({ reason }) => {
              await run(async () => {
                const { error } = await supabase!.rpc("cancel_invoice", {
                  p_id: cancelTarget!.id,
                  p_reason: reason,
                  p_version: cancelTarget!.version,
                })
                if (error) throw error
                await refresh()
                setCancelTarget(null)
                toast.success("Invoice cancelled")
              })
            }}
          >
            <FieldGroup>
              <FormField
                name="reason"
                label="Cancellation reason"
                value={cancellationReason}
                onChange={setCancellationReason}
                multiline
                required
              />
            </FieldGroup>
            {error && (
              <Alert variant="destructive">
                <AlertTitle>Unable to cancel invoice</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>
                Keep invoice
              </AlertDialogCancel>
              <AlertDialogAction
                type="submit"
                variant="destructive"
                disabled={busy}
              >
                {busy ? "Cancelling…" : "Cancel invoice"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </ValidatedForm>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
