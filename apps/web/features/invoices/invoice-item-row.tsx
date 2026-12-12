import { useFormContext, useWatch } from "react-hook-form"
import { Copy, Trash2 } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { FieldGroup } from "@workspace/ui/components/field"
import { FormField, FormSelect } from "@/components/forms"
import { money, totals, type Invoice } from "@/lib/invoice"
import { ItemAutocomplete } from "./item-autocomplete"

export function InvoiceItemRow({
  index,
  customerId,
  onlyItem,
  onCopy,
  onRemove,
}: {
  index: number
  customerId: string
  onlyItem: boolean
  onCopy: () => void
  onRemove: () => void
}) {
  const {
    control,
    setValue,
    formState: { isSubmitted },
  } = useFormContext<Invoice>()
  const path = `items.${index}` as const
  const item = useWatch({ control, name: path })
  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Item {index + 1}</p>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Copy item ${index + 1}`}
            onClick={onCopy}
          >
            <Copy data-icon="inline-start" />
            Copy
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove item ${index + 1}`}
            disabled={onlyItem}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      <FieldGroup className="grid md:grid-cols-2">
        {(
          [
            ["title", "Product name"],
            ["description", "Description"],
            ["hsn", "HSN"],
            ["quantity", "Quantity"],
            ["unit_price", "Unit price"],
          ] as const
        ).map(([key, label]) =>
          key === "title" || key === "description" ? (
            <ItemAutocomplete
              key={key}
              name={`items.${index}.${key}`}
              label={`${label} · ${index + 1}`}
              customerId={customerId}
              searchField={key}
              onSelect={(suggestion) =>
                setValue(path, suggestion, {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                })
              }
            />
          ) : (
            <FormField
              key={key}
              name={`items.${index}.${key}`}
              label={`${label} · ${index + 1}`}
              required={key !== "hsn"}
              type={key === "hsn" ? "text" : "number"}
              min={key === "quantity" ? "0.01" : "0"}
              step="0.01"
            />
          )
        )}
        <FormSelect
          name={`items.${index}.unit`}
          label={`Unit · ${index + 1}`}
          id={`unit-${index}`}
          options={[
            { value: "Nos", label: "Nos (pieces)" },
            { value: "Kgs", label: "Kgs (kilograms)" },
          ]}
        />
      </FieldGroup>
      <p className="text-right text-sm font-medium">
        Amount {money(totals([item], "0", true).subtotal)}
      </p>
    </div>
  )
}
