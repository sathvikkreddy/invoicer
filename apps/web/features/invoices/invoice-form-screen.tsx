import { QueryStatus } from "@/components/query-status"
import type { Customer, InvoiceDefaults } from "@/lib/invoice"
import { invoiceDetailQuery, toEditorInvoice } from "./invoice-query"
import {
  defaultsQuery,
  customersQuery,
  afterWrite,
} from "@/features/workspace/queries"
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import { FormProvider, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { invoiceSchema } from "@/lib/validation"
import { FormSubmission } from "@/components/validated-form"
import { useEffect, useLayoutEffect, useState } from "react"
import { useNavigate } from "react-router"
import { EditControls } from "@/components/edit-controls"
import { FieldGroup } from "@workspace/ui/components/field"
import { FormField } from "@/components/forms"
import { ValidatedForm } from "@/components/validated-form"
import { cancellationSchema } from "@/lib/validation"
import { toast } from "sonner"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import { useInvoicePdf } from "./use-invoice-pdf"
import { emptyDefaults, newInvoice, today, type Invoice } from "@/lib/invoice"
import { supabase } from "@/lib/supabase"
import { InvoiceEditor } from "./invoice-editor"
import { PdfPreview } from "./pdf-preview"
import {
  RecordStatus,
  WorkspacePage,
} from "@/features/workspace/workspace-page"
import {
  useBusiness,
  useBusinessId,
} from "@/features/workspace/workspace-shell"
import { useWorkspaceAction } from "@/features/workspace/workspace-action"
import { useDraft } from "@/features/workspace/draft-navigation"

export function InvoiceFormScreen({
  id,
  duplicateId,
}: {
  id?: string
  duplicateId?: string
}) {
  const businessId = useBusinessId()
  const [editing, setEditing] = useState(!id)
  const preferences = useQuery({
    ...defaultsQuery(businessId),
    enabled: editing,
  })
  const directory = useQuery({
    ...customersQuery(businessId),
    enabled: editing,
  })
  const sourceId = duplicateId || id
  const detail = useQuery({
    ...invoiceDetailQuery(businessId, sourceId ?? ""),
    enabled: Boolean(sourceId),
    select: toEditorInvoice,
  })
  const error = detail.error?.message ?? ""
  const record = id ? "View" : "New"
  if (sourceId && !detail.data) {
    return (
      <WorkspacePage
        section="Invoices"
        title="Invoices"
        record={id ? "Invoice" : "New invoice"}
      >
        {error && <button onClick={() => void detail.refetch()}>Retry</button>}
        <RecordStatus error={error} href="/invoices" />
      </WorkspacePage>
    )
  }
  const queries = [
    ...(sourceId ? [detail] : []),
    ...(editing ? [preferences, directory] : []),
  ]
  return (
    <>
      <QueryStatus queries={queries} label="invoice" />
      {(!editing || (preferences.data && directory.data)) && (
        <InvoiceDraft
          source={detail.data}
          record={record}
          duplicated={Boolean(duplicateId)}
          defaults={preferences.data ?? emptyDefaults()}
          customers={directory.data ?? []}
          editing={editing}
          setEditing={setEditing}
        />
      )}
    </>
  )
}

type EditorResources = {
  defaults: InvoiceDefaults
  customers: Customer[]
  editing: boolean
  setEditing: (value: boolean) => void
}

function InvoiceDraft({
  source,
  record,
  duplicated,
  ...resources
}: EditorResources & {
  source?: Invoice
  record: "View" | "New"
  duplicated: boolean
}) {
  const businessId = useBusinessId()
  const [blank] = useState(() => ({
    ...newInvoice(resources.defaults),
    business_id: businessId,
  }))
  const invoice = !source
    ? blank
    : duplicated
      ? {
          ...source,
          id: blank.id,
          invoice_number: undefined,
          version: undefined,
          invoice_date: today(),
          seller: undefined,
          financial_year: undefined,
          cancelled_at: null,
          cancellation_reason: "",
          legacy_source: undefined,
        }
      : source
  return (
    <InvoiceForm
      initialInvoice={invoice}
      record={record}
      duplicated={duplicated}
      {...resources}
    />
  )
}

function InvoiceForm({
  defaults,
  customers,
  editing,
  setEditing,
  initialInvoice,
  record,
  duplicated,
}: EditorResources & {
  initialInvoice: Invoice
  record: "New" | "View"
  duplicated: boolean
}) {
  const business = useBusiness()
  const navigate = useNavigate()
  const pdf = useInvoicePdf()
  const { busy, error, setError, run } = useWorkspaceAction()
  const { dirty, setDirty, isActive } = useDraft(duplicated)
  const form = useForm<Invoice>({
    defaultValues: initialInvoice,
    resolver: zodResolver(invoiceSchema),
  })
  const {
    control,
    getValues,
    reset,
    formState: { isDirty },
  } = form
  const [invoiceNumber, cancelledAt, cancellationReason, legacySource] =
    useWatch({
      control,
      name: [
        "invoice_number",
        "cancelled_at",
        "cancellation_reason",
        "legacy_source",
      ],
    })
  useLayoutEffect(() => {
    if (isDirty) setDirty(true)
  }, [isDirty, setDirty])
  const [invoiceTab, setInvoiceTab] = useState("form")
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState("")
  const client = useQueryClient()
  const write = useMutation({
    mutationFn: async (
      action:
        { invoice: Invoice } | { id: string; reason: string; version?: number }
    ) => {
      const result =
        "invoice" in action
          ? await supabase!.rpc("save_invoice", {
              p: { ...action.invoice, business_id: business.id },
            })
          : await supabase!.rpc("cancel_invoice", {
              p_id: action.id,
              p_reason: action.reason,
              p_version: action.version,
            })
      if (result.error) throw result.error
      return "invoice" in action ? action.invoice.id : action.id
    },
    onSuccess: async (id) => {
      await afterWrite.invoice(client, business.id, id)
    },
  })
  useEffect(() => {
    if (!editing && record === "View") reset(initialInvoice)
  }, [initialInvoice, editing, record, reset])
  async function saveInvoice(target: Invoice, event: React.FormEvent) {
    event.preventDefault()
    if (!editing || busy || target.cancelled_at) return
    await run(async () => {
      const id = await write.mutateAsync({ invoice: target })
      toast.success("Invoice saved")
      if (!isActive()) return
      reset(target)
      setDirty(false)
      setEditing(false)
      setInvoiceTab("form")
      if (isActive()) navigate(`/invoices/${id}`, { replace: true })
    })
  }
  return (
    <WorkspacePage
      section="Invoices"
      record={invoiceNumber || "New invoice"}
      title={invoiceNumber || "New invoice"}
      error={error}
      actions={
        <div className="flex flex-wrap gap-2">
          {!editing && (
            <>
              <Button
                variant="outline"
                disabled={busy || pdf.loading}
                onClick={() => void pdf.generate(getValues(), "download")}
              >
                Download PDF
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  navigate(`/invoices/new?duplicate=${initialInvoice.id}`)
                }
              >
                Duplicate
              </Button>
              {!cancelledAt && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setReason("")
                    setError("")
                    setCancelling(true)
                  }}
                >
                  Cancel invoice
                </Button>
              )}
            </>
          )}
          {!cancelledAt && (
            <EditControls
              form="invoice-editor"
              busy={busy}
              editing={editing}
              onEdit={() => {
                setInvoiceTab("form")
                setEditing(true)
              }}
              onCancel={() => {
                reset()
                setDirty(false)
                setError("")
                setInvoiceTab("form")
                pdf.close()
                if (record === "New") navigate("/invoices")
                else setEditing(false)
              }}
            />
          )}
        </div>
      }
    >
      {cancelledAt && (
        <Alert>
          <AlertTitle>Cancelled invoice · read-only</AlertTitle>
          <AlertDescription>
            {!legacySource?.cancellation_date_unknown &&
              `Cancelled on ${new Date(cancelledAt).toLocaleDateString("en-IN")}. `}
            Reason: {cancellationReason}. This invoice number remains reserved.
          </AlertDescription>
        </Alert>
      )}
      {pdf.loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Preparing your PDF…
        </p>
      )}
      <Tabs
        value={invoiceTab}
        onValueChange={(value) => {
          setInvoiceTab(value as string)
          if (value === "preview")
            void (invoiceNumber && !dirty && !isDirty
              ? pdf.generate(getValues(), "preview")
              : pdf.previewDraft(getValues()))
        }}
        className="gap-6"
      >
        <TabsList variant="line" aria-label="Invoice view">
          <TabsTrigger value="form">Form</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>
        <TabsContent
          value="form"
          keepMounted
          onSubmitCapture={() => setInvoiceTab("form")}
        >
          <FormProvider {...form}>
            <FormSubmission<Invoice> id="invoice-editor" onSubmit={saveInvoice}>
              <InvoiceEditor
                customers={customers}
                business={business}
                defaults={defaults}
                editing={editing}
                busy={busy || !editing}
              />
            </FormSubmission>
          </FormProvider>
        </TabsContent>
        <TabsContent value="preview">
          <PdfPreview preview={pdf.preview} loading={pdf.loading} />
        </TabsContent>
      </Tabs>
      <AlertDialog
        open={cancelling}
        onOpenChange={(open) => {
          if (!open && !busy) setCancelling(false)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel {invoiceNumber}?</AlertDialogTitle>
            <AlertDialogDescription>
              This keeps the invoice and reserves its number permanently.
              Cancelled invoices are read-only and excluded from active totals.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ValidatedForm
            key={String(cancelling)}
            schema={cancellationSchema}
            values={{ reason }}
            className="flex flex-col gap-4"
            onSubmit={async ({ reason }) => {
              await run(async () => {
                await write.mutateAsync({
                  id: getValues("id"),
                  reason,
                  version: getValues("version"),
                })
                setCancelling(false)
                toast.success("Invoice cancelled")
              })
            }}
          >
            <FieldGroup>
              <FormField
                name="reason"
                label="Cancellation reason"
                value={reason}
                onChange={setReason}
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
    </WorkspacePage>
  )
}
