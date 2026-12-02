"use client"

import { useEffect, type FormEvent, type ReactNode } from "react"
import { FormProvider, useForm, type FieldValues } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"

export function ValidatedForm<T extends FieldValues>({
  id,
  values,
  schema,
  onSubmit,
  children,
  className,
}: {
  id?: string
  values: T
  schema: z.ZodType<T, T>
  onSubmit: (
    values: T,
    event: FormEvent<HTMLFormElement>
  ) => void | Promise<void>
  children: ReactNode
  className?: string
}) {
  const form = useForm<T>({
    values,
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldUseNativeValidation: false,
    shouldFocusError: true,
    resetOptions: {
      keepErrors: true,
      keepIsSubmitted: true,
      keepSubmitCount: true,
      keepTouched: true,
    },
  })
  const { isSubmitted, errors } = form.formState
  const { trigger } = form
  // Selecting a customer, copying an address or removing a row changes several fields at once.
  // Only recheck these external updates after an explicit submission attempt.
  useEffect(() => {
    if (isSubmitted) void trigger()
  }, [values, isSubmitted, trigger])
  return (
    <FormProvider {...form}>
      <form
        id={id}
        className={className}
        noValidate
        onSubmit={(event) =>
          void form.handleSubmit((data) => onSubmit(data, event))(event)
        }
      >
        {isSubmitted && Object.keys(errors).length > 0 && (
          <Alert variant="destructive" className="mb-6">
            <AlertTitle>Check the highlighted fields</AlertTitle>
            <AlertDescription>
              Fix the details shown below, then try again. Nothing has been
              saved or downloaded.
            </AlertDescription>
          </Alert>
        )}
        {children}
      </form>
    </FormProvider>
  )
}
