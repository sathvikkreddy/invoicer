import { useState } from "react"
import { Button } from "@workspace/ui/components/button"
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from "@workspace/ui/components/alert"
import { Toaster } from "@workspace/ui/components/sonner"
import { FieldGroup } from "@workspace/ui/components/field"
import { AddressFields, FormField } from "@/components/forms"
import { ValidatedForm } from "@/components/validated-form"
import { businessSchema } from "@/lib/validation"
import { emptyAddress, type Business } from "@/lib/invoice"

export function BusinessSetup({
  busy,
  error,
  onCreate,
  onSignOut,
}: {
  busy: boolean
  error: string
  onCreate: (business: Business) => Promise<void>
  onSignOut: () => void
}) {
  const [business, setBusiness] = useState<Business>({
    ...emptyAddress(),
    email: "",
    phone: "",
  })
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center gap-6 p-6 py-12">
      <Toaster />
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Set up your business
        </h1>
        <p className="mt-2 text-muted-foreground">
          Add your seller details to start creating invoices.
        </p>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Unable to create business</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <ValidatedForm
        values={business}
        schema={businessSchema}
        onSubmit={onCreate}
      >
        <fieldset disabled={busy} className="flex flex-col gap-6">
          <AddressFields
            name=""
            prefix="Business"
            gstinRequired
            value={business}
            onChange={(value) => setBusiness({ ...business, ...value })}
          />
          <FieldGroup>
            <FormField
              name="email"
              label="Email"
              type="email"
              value={business.email}
              onChange={(email) => setBusiness({ ...business, email })}
            />
            <FormField
              name="phone"
              label="Phone"
              value={business.phone}
              onChange={(phone) => setBusiness({ ...business, phone })}
            />
          </FieldGroup>
          <Button type="submit">
            {busy ? "Creating…" : "Create business"}
          </Button>
        </fieldset>
      </ValidatedForm>
      <Button variant="ghost" disabled={busy} onClick={onSignOut}>
        Sign out
      </Button>
    </main>
  )
}
