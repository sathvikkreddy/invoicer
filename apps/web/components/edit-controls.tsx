import { Button } from "@workspace/ui/components/button"

export function EditControls({
  editing,
  busy,
  form,
  onEdit,
  onCancel,
}: {
  editing: boolean
  busy: boolean
  form: string
  onEdit: () => void
  onCancel: () => void
}) {
  return editing ? (
    <div className="flex gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={onCancel}
      >
        Cancel
      </Button>
      <Button type="submit" form={form} disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </Button>
    </div>
  ) : (
    <Button type="button" disabled={busy} onClick={onEdit}>
      Edit
    </Button>
  )
}
