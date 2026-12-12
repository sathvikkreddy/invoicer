import { QueryStatus } from "@/components/query-status"
import { keys, afterWrite } from "@/features/workspace/queries"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@workspace/ui/components/tooltip"
import { ClipboardPaste } from "lucide-react"
import { EditControls } from "@/components/edit-controls"
import { useState } from "react"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { FieldGroup } from "@workspace/ui/components/field"
import { supabase } from "@/lib/supabase"
import { emptyAddress, type Customer } from "@/lib/invoice"
import { customerSchema } from "@/lib/validation"
import { AddressFields, FormField, Section } from "@/components/forms"
import { ValidatedForm } from "@/components/validated-form"
import {
  RecordStatus,
  WorkspacePage,
} from "@/features/workspace/workspace-page"
import { useBusinessId } from "@/features/workspace/workspace-shell"
import { useWorkspaceAction } from "@/features/workspace/workspace-action"
import { useDraft } from "@/features/workspace/draft-navigation"

export function CustomerFormScreen({ id }: { id?: string }) {
  const businessId = useBusinessId()
  const detail = useQuery({
    queryKey: keys.customer(businessId, id ?? ""),
    enabled: Boolean(id),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase!
        .from("customers")
        .select("*")
        .eq("id", id!)
        .eq("business_id", businessId)
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error("Customer not found.")
      return data as Customer
    },
  })
  const customer = id
    ? detail.data
    : { ...emptyAddress(), id: "", shipping: emptyAddress(), terms: "" }
  const error = detail.error?.message ?? ""
  if (!customer) {
    return (
      <WorkspacePage
        section="Customers"
        title="Customers"
        record={id ? "Customer" : "New customer"}
      >
        {error && <button onClick={() => void detail.refetch()}>Retry</button>}
        <RecordStatus error={error} href="/customers" />
      </WorkspacePage>
    )
  }
  return (
    <>
      {id && <QueryStatus queries={[detail]} label="customer" />}
      <CustomerForm initialCustomer={customer} />
    </>
  )
}

function CustomerForm({ initialCustomer }: { initialCustomer: Customer }) {
  const [draft, setCustomer] = useState(initialCustomer)
  const [editing, setEditing] = useState(!initialCustomer.id)
  const customer = editing ? draft : initialCustomer
  const businessId = useBusinessId()
  const { busy, error, setError, run } = useWorkspaceAction()
  const { setDirty, isActive } = useDraft()
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: async (input: Customer) => {
      const { id, ...values } = input
      const result = id
        ? await supabase!
            .from("customers")
            .update(values)
            .eq("id", id)
            .eq("business_id", businessId)
            .select("id")
            .single()
        : await supabase!
            .from("customers")
            .insert({ ...values, business_id: businessId })
      if (result.error) throw result.error
    },
    onSuccess: async (_, input) => {
      await afterWrite.customer(client, businessId, input.id)
    },
  })
  const navigate = useNavigate()
  return (
    <WorkspacePage
      section="Customers"
      title={customer.id ? customer.name : "New customer"}
      record={
        initialCustomer.id
          ? initialCustomer.gstin || initialCustomer.name
          : "New customer"
      }
      actions={
        <EditControls
          form="customer-form"
          editing={editing}
          busy={busy}
          onEdit={() => {
            setCustomer(initialCustomer)
            setEditing(true)
          }}
          onCancel={() => {
            setDirty(false)
            setError("")
            if (!customer.id) return navigate("/customers")
            setCustomer(initialCustomer)
            setEditing(false)
          }}
        />
      }
      error={error}
    >
      <ValidatedForm
        id="customer-form"
        key={String(editing)}
        schema={customerSchema}
        values={customer}
        onSubmit={async (validated) => {
          if (!editing || busy) return
          await run(async () => {
            await save.mutateAsync(validated)
            setDirty(false)
            if (isActive()) navigate("/customers")
            toast.success("Customer saved")
          })
        }}
      >
        <fieldset disabled={!editing || busy} className="flex flex-col gap-6">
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
            <Section
              title="Default shipping details"
              action={
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Copy billing details"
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
                      />
                    }
                  >
                    <ClipboardPaste />
                  </TooltipTrigger>
                  <TooltipContent>Copy billing details</TooltipContent>
                </Tooltip>
              }
            >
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
        </fieldset>
      </ValidatedForm>
    </WorkspacePage>
  )
}
