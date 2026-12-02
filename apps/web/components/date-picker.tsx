"use client"

import { useState, type RefCallback } from "react"
import { CalendarDays } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Calendar } from "@workspace/ui/components/calendar"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
} from "@workspace/ui/components/popover"

export function DatePicker({
  id,
  label,
  value,
  onChange,
  required,
  min,
  max,
  inputRef,
  onBlur,
  ...a11y
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  min?: string
  max?: string
  inputRef?: RefCallback<HTMLElement>
  onBlur?: () => void
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = value ? new Date(`${value}T00:00:00`) : undefined
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            ref={inputRef}
            onBlur={onBlur}
            {...a11y}
            type="button"
            variant="outline"
            data-date-picker
            className="w-full justify-between"
            aria-required={required}
          />
        }
      >
        {selected
          ? selected.toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : "Pick a date"}
        <CalendarDays data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto max-w-[calc(100vw-2rem)] p-2"
      >
        <PopoverTitle className="sr-only">{label}</PopoverTitle>
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          disabled={(date) =>
            Boolean(
              (min && date < new Date(`${min}T00:00:00`)) ||
              (max && date > new Date(`${max}T00:00:00`))
            )
          }
          required={required}
          className="[--cell-size:--spacing(10)]"
          onSelect={(date: Date | undefined) => {
            if (!date) return
            onChange(
              `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
            )
            setOpen(false)
          }}
        />
        {!required && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onChange("")
              setOpen(false)
            }}
          >
            Clear date
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
