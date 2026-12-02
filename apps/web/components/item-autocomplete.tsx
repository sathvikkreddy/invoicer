"use client"
import { useState } from "react"
import { Controller, useFormContext } from "react-hook-form"
import { Field, FieldLabel, FieldError } from "@workspace/ui/components/field"
import { Button } from "@workspace/ui/components/button"
import {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxGroup,
  ComboboxList,
  ComboboxItem,
} from "@workspace/ui/components/combobox"
import { InputGroupTextarea } from "@workspace/ui/components/input-group"
import {
  useItemSuggestions,
  type ItemSuggestion,
} from "@/hooks/use-item-suggestions"
import { copyItem, money, type Item } from "@/lib/invoice"

export function ItemAutocomplete({
  name,
  label,
  value,
  customerId,
  searchField,
  onChange,
  onSelect,
}: {
  name: string
  label: string
  value: string
  customerId: string
  searchField: "title" | "description"
  onChange: (value: string) => void
  onSelect: (item: Item) => void
}) {
  const { control } = useFormContext()
  const [open, setOpen] = useState(false)
  const active = open && Boolean(customerId && value.trim())
  const suggestions = useItemSuggestions(customerId, searchField, value, active)
  const id = label.toLowerCase().replaceAll(/[^a-z0-9]/g, "-")
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Combobox
            modal={false}
            items={suggestions.rows}
            filter={null}
            value={null}
            inputValue={value}
            open={active}
            onOpenChange={setOpen}
            itemToStringLabel={(item: ItemSuggestion) => item[searchField]}
            onInputValueChange={(next, details) => {
              if (details.reason === "input-change") {
                field.onChange(next)
                onChange(next)
              }
            }}
            onValueChange={(item: ItemSuggestion | null) => {
              if (item) {
                onSelect(copyItem(item))
                setOpen(false)
              }
            }}
          >
            <ComboboxInput
              id={id}
              name={name}
              ref={field.ref}
              onBlur={field.onBlur}
              showTrigger={false}
              aria-invalid={fieldState.invalid}
              aria-required={searchField === "title"}
              aria-describedby={fieldState.invalid ? `${id}-error` : undefined}
              className="min-h-10 w-full"
              {...(searchField === "description"
                ? { render: <InputGroupTextarea /> }
                : {})}
            />
            <ComboboxContent
              align="start"
              side="bottom"
              className="max-w-[calc(100vw-2rem)]"
            >
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Saved items for this billed customer · selecting fills the whole
                item
              </p>
              <ComboboxList>
                <ComboboxGroup aria-label="Matching saved items">
                  {suggestions.rows.map((item, index) => (
                    <ComboboxItem key={index} value={item}>
                      <div className="flex min-w-0 flex-col gap-1 py-1">
                        <span className="font-medium break-words">
                          {item.title}
                        </span>
                        {item.description && (
                          <span className="line-clamp-3 text-xs whitespace-pre-line text-muted-foreground">
                            {item.description}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          HSN {item.hsn} · {item.quantity} {item.unit} ·{" "}
                          {money(item.unit_price)} / {item.unit}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {item.invoice_number} · {item.invoice_date}
                        </span>
                      </div>
                    </ComboboxItem>
                  ))}
                </ComboboxGroup>
              </ComboboxList>
              {suggestions.loading && (
                <p
                  role="status"
                  className="px-3 py-2 text-sm text-muted-foreground"
                >
                  Finding saved items…
                </p>
              )}
              {!suggestions.loading &&
                !suggestions.error &&
                !suggestions.rows.length && (
                  <p
                    role="status"
                    className="px-3 py-2 text-sm text-muted-foreground"
                  >
                    No matching saved items. You can keep typing a new item.
                  </p>
                )}
              {suggestions.error && (
                <div className="flex items-center justify-between gap-2 p-2">
                  <p role="status" className="text-sm text-muted-foreground">
                    Unable to load saved items.
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={suggestions.retry}
                  >
                    Try again
                  </Button>
                </div>
              )}
              {suggestions.more && !suggestions.error && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  disabled={suggestions.loading}
                  onClick={suggestions.loadMore}
                >
                  More matching items
                </Button>
              )}
            </ComboboxContent>
          </Combobox>
          {fieldState.error && (
            <FieldError id={`${id}-error`}>
              {fieldState.error.message}
            </FieldError>
          )}
        </Field>
      )}
    />
  )
}
