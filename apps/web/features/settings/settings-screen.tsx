import { QueryStatus } from "@/components/query-status"
import { keys, defaultsQuery, afterWrite } from "@/features/workspace/queries"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { BusinessWorkspace, InvoiceDefaults } from "@/lib/invoice"
import { EditControls } from "@/components/edit-controls"
import { useState } from "react"
import { toast } from "sonner"
import { FieldGroup } from "@workspace/ui/components/field"
import { supabase } from "@/lib/supabase"
import { settingsSchema } from "@/lib/validation"
import {
  AddressFields,
  FormField,
  FormSelect,
  Section,
} from "@/components/forms"
import { ValidatedForm } from "@/components/validated-form"
import { WorkspacePage } from "@/features/workspace/workspace-page"
import { useBusiness } from "@/features/workspace/workspace-shell"
import { useWorkspaceAction } from "@/features/workspace/workspace-action"
import { useDraft } from "@/features/workspace/draft-navigation"

export function SettingsScreen() {
  const business = useBusiness()
  const defaults = useQuery(defaultsQuery(business.id))
  return (
    <>
      <QueryStatus queries={[defaults]} label="invoice defaults" />
      {defaults.data && (
        <SettingsForm business={business} defaults={defaults.data} />
      )}
    </>
  )
}

function SettingsForm(workspace: {
  business: BusinessWorkspace
  defaults: InvoiceDefaults
}) {
  const [editing, setEditing] = useState(false)
  const [sellerDraft, setBusiness] = useState(workspace.business)
  const [defaultsDraft, setDefaults] = useState(workspace.defaults)
  const business = editing ? sellerDraft : workspace.business
  const defaults = editing ? defaultsDraft : workspace.defaults
  const client = useQueryClient()
  const queryKey = keys.settings(business.id)
  const save = useMutation({
    mutationFn: async (next: {
      business: BusinessWorkspace
      defaults: InvoiceDefaults
    }) => {
      const { error } = await supabase!.rpc("save_business_settings", {
        p_business_id: business.id,
        p_business: next.business,
        p_defaults: next.defaults,
      })
      if (error) throw error
    },
    onMutate: async (next) => {
      await client.cancelQueries({ queryKey })
      const previous = {
        business: client.getQueryData(keys.profile(business.id)),
        defaults: client.getQueryData(keys.defaults(business.id)),
      }
      client.setQueryData(keys.profile(business.id), next.business)
      client.setQueryData(keys.defaults(business.id), next.defaults)
      return previous
    },
    onError: (_, __, previous) => {
      if (previous) {
        client.setQueryData(keys.profile(business.id), previous.business)
        client.setQueryData(keys.defaults(business.id), previous.defaults)
      }
    },
    onSettled: () => afterWrite.settings(client, business.id),
  })
  const { busy, error, setError, run } = useWorkspaceAction()
  const { setDirty } = useDraft()

  return (
    <WorkspacePage
      section="Settings"
      title="Business settings"
      error={error}
      actions={
        <EditControls
          form="settings-form"
          editing={editing}
          busy={busy}
          onEdit={() => {
            setBusiness(workspace.business)
            setDefaults(workspace.defaults)
            setEditing(true)
          }}
          onCancel={() => {
            setBusiness(workspace.business)
            setDefaults(workspace.defaults)
            setDirty(false)
            setError("")
            setEditing(false)
          }}
        />
      }
    >
      <ValidatedForm
        id="settings-form"
        key={String(editing)}
        schema={settingsSchema}
        values={{ ...business, invoice_defaults: defaults }}
        onSubmit={async (validated) => {
          if (!editing || busy) return
          await run(async () => {
            const { invoice_defaults, ...seller } = validated
            await save.mutateAsync({
              business: { ...business, ...seller },
              defaults: invoice_defaults,
            })
            setDirty(false)
            setEditing(false)
            toast.success("Settings saved")
          })
        }}
      >
        <fieldset
          disabled={!editing || busy}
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
            description={`${business.invoice_prefix}/YYYY-YY/number · Restarts on April 1`}
          >
            <p className="text-sm text-muted-foreground">
              Numbers are assigned automatically on first save and are never
              reused.
            </p>
          </Section>
        </fieldset>
      </ValidatedForm>
    </WorkspacePage>
  )
}
