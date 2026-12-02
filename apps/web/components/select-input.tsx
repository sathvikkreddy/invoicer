"use client"

import type { RefCallback } from "react"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

export function SelectInput({
  id,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  required = false,
  inputRef,
  onBlur,
  ...a11y
}: {
  id: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
  required?: boolean
  inputRef?: RefCallback<HTMLElement>
  onBlur?: () => void
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}) {
  const hasEmptyOption = options.some((option) => option.value === "")
  const items = hasEmptyOption
    ? options
    : [{ value: null, label: placeholder }, ...options]
  return (
    <Select
      items={items}
      value={value || (hasEmptyOption ? "" : null)}
      onValueChange={(v) => onChange(v ?? "")}
    >
      <SelectTrigger
        id={id}
        ref={inputRef}
        onBlur={onBlur}
        aria-required={required}
        {...a11y}
        className="w-full"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
