import type { ReactNode, RefCallback } from "react"
import { Controller, useFormContext } from "react-hook-form"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardAction,
} from "@workspace/ui/components/card"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Textarea } from "@workspace/ui/components/textarea"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
  EmptyContent,
} from "@workspace/ui/components/empty"
import { FileText } from "lucide-react"
import type { Address } from "@/lib/invoice"
import { DatePicker } from "./date-picker"
import { SelectInput } from "./select-input"

type FormFieldProps = {
  label: string
  normalize?: (value: string) => string
  multiline?: boolean
  required?: boolean
  type?: string
  min?: string
  step?: string
  placeholder?: string
  max?: string
}
type ControlledValue = {
  value: string
  onChange: (value: string) => void
}

export function FormField(
  props: FormFieldProps &
    (
      | ({ name: string } & Partial<ControlledValue>)
      | ({ name?: undefined } & ControlledValue)
    )
) {
  return props.name !== undefined ? (
    <RegisteredField {...props} name={props.name} />
  ) : (
    <FieldInput {...props} />
  )
}
function RegisteredField(
  props: FormFieldProps & { name: string } & Partial<ControlledValue>
) {
  const { control } = useFormContext()
  return (
    <Controller
      name={props.name}
      control={control}
      render={({ field, fieldState }) => (
        <FieldInput
          {...props}
          value={props.value ?? field.value ?? ""}
          error={fieldState.error?.message}
          inputRef={field.ref}
          onBlur={field.onBlur}
          onChange={(value) => {
            const next = props.normalize?.(value) ?? value
            field.onChange(next)
            props.onChange?.(next)
          }}
        />
      )}
    />
  )
}
function FieldInput({
  label,
  value,
  onChange,
  multiline = false,
  error,
  inputRef,
  onBlur,
  name,
  normalize: _normalize,
  required,
  ...props
}: FormFieldProps &
  ControlledValue & {
    name?: string
    error?: string
    inputRef?: RefCallback<HTMLElement>
    onBlur?: () => void
  }) {
  const id = label.toLowerCase().replaceAll(/[^a-z0-9]/g, "-")
  const a11y = {
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${id}-error` : undefined,
    "aria-required": required,
  }
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {props.type === "date" ? (
        <DatePicker
          id={id}
          label={label}
          value={value}
          onChange={onChange}
          required={required}
          min={props.min}
          max={props.max}
          inputRef={inputRef}
          onBlur={onBlur}
          {...a11y}
        />
      ) : multiline ? (
        <Textarea
          id={id}
          name={name}
          ref={inputRef}
          value={value}
          onBlur={onBlur}
          onChange={(e) => onChange(e.target.value)}
          placeholder={props.placeholder}
          {...a11y}
        />
      ) : (
        <Input
          id={id}
          name={name}
          ref={inputRef}
          value={value}
          onBlur={onBlur}
          onChange={(e) => onChange(e.target.value)}
          {...props}
          {...a11y}
        />
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
export function FormSelect({
  name,
  label,
  id,
  onChange,
  value,
  ...props
}: {
  name: string
  label: string
  id: string
  value?: string
  onChange?: (value: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
  required?: boolean
}) {
  const { control } = useFormContext()
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <SelectInput
            {...props}
            id={id}
            value={value ?? field.value ?? ""}
            inputRef={field.ref}
            onBlur={field.onBlur}
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.invalid ? `${id}-error` : undefined}
            onChange={(value) => {
              field.onChange(value)
              onChange?.(value)
            }}
          />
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
export function AddressFields({
  value,
  onChange,
  prefix,
  name,
  gstinRequired = false,
}: {
  prefix: string
  gstinRequired?: boolean
} & (
  | { name?: string; value: Address; onChange: (value: Address) => void }
  | { name: string; value?: undefined; onChange?: undefined }
)) {
  function field(key: keyof Address) {
    const path = name ? `${name}.${key}` : name === "" ? key : undefined
    if (!value) return { name: name ? `${name}.${key}` : key }
    return {
      name: path,
      value: value[key],
      onChange: (next: string) =>
        onChange({
          ...value,
          [key]: key === "gstin" ? next.toUpperCase() : next,
        }),
    }
  }
  return (
    <FieldGroup>
      <FormField {...field("name")} label={`${prefix} name`} required />
      <FormField
        {...field("gstin")}
        normalize={(value) => value.toUpperCase()}
        label={`${prefix} GSTIN`}
        required={gstinRequired}
        placeholder={
          gstinRequired
            ? "15-character GSTIN"
            : "Optional for unregistered customers"
        }
      />
      <FormField
        {...field("address")}
        label={`${prefix} address`}
        multiline
        required
      />
      <FormField
        {...field("state_code")}
        label={`${prefix} state code`}
        required
      />
    </FieldGroup>
  )
}
export function Section({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
export function NoRecords({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileText />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}
