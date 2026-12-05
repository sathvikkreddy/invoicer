"use client"

import { useState, type ReactNode } from "react"
import { Columns3 } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuCheckboxItem,
} from "@workspace/ui/components/dropdown-menu"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@workspace/ui/components/tooltip"
import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableHead,
  TableCell,
} from "@workspace/ui/components/table"

export type RecordColumn<T> = {
  id: string
  label: string
  render: (row: T) => ReactNode
  footer?: ReactNode
  align?: "right"
}

export function TableAction({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            className="inline-flex"
            onClick={(event) => event.stopPropagation()}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function RecordTable<T extends { id: string }>({
  rows,
  columns,
  label,
  footerLabel,
  search,
  filters,
  onOpen,
  rowLabel,
  disabled = false,
}: {
  rows: T[]
  columns: RecordColumn<T>[]
  label: string
  footerLabel: string
  search?: ReactNode
  filters?: ReactNode
  onOpen: (row: T) => void
  rowLabel: (row: T) => string
  disabled?: boolean
}) {
  const [hidden, setHidden] = useState<string[]>([])
  const visible = columns.filter((column) => !hidden.includes(column.id))
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        {search}
        {filters}
        <div className="ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="outline" />}
            >
              <Columns3 data-icon="inline-start" /> Columns
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                {columns.map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={!hidden.includes(column.id)}
                    disabled={
                      visible.length === 1 && visible[0]?.id === column.id
                    }
                    closeOnClick={false}
                    onCheckedChange={(checked) =>
                      setHidden((current) =>
                        checked
                          ? current.filter((id) => id !== column.id)
                          : [...current, column.id]
                      )
                    }
                  >
                    {column.label}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            {visible.map((column) => (
              <TableHead
                key={column.id}
                className={column.align === "right" ? "text-right" : undefined}
              >
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              tabIndex={disabled ? undefined : 0}
              aria-label={rowLabel(row)}
              aria-disabled={disabled || undefined}
              className="cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
              onClick={(event) => {
                if (
                  !disabled &&
                  !(event.target as HTMLElement).closest(
                    "button, a, [role=button]"
                  )
                )
                  onOpen(row)
              }}
              onKeyDown={(event) => {
                if (
                  !disabled &&
                  event.target === event.currentTarget &&
                  (event.key === "Enter" || event.key === " ")
                ) {
                  event.preventDefault()
                  onOpen(row)
                }
              }}
            >
              {visible.map((column) => (
                <TableCell
                  key={column.id}
                  className={
                    column.align === "right" ? "text-right" : undefined
                  }
                >
                  {column.render(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {!rows.length && (
            <TableRow>
              <TableCell colSpan={visible.length}>
                No matching records.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        <TableFooter>
          <TableRow>
            {visible.map((column, index) => (
              <TableCell
                key={column.id}
                className={column.align === "right" ? "text-right" : undefined}
              >
                {index === 0 && (
                  <span>
                    {footerLabel}
                    {column.footer != null ? ": " : ""}
                  </span>
                )}
                {column.footer}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  )
}
