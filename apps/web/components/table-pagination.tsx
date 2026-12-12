import { useId, useState } from "react"
import {
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { SelectInput } from "./select-input"
import { Field, FieldLabel } from "@workspace/ui/components/field"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@workspace/ui/components/pagination"

export function usePaginationControls(filterKey: string) {
  const [pageSize, setPageSize] = useState<number | "all">(10)
  const [position, setPosition] = useState({ key: filterKey, page: 0 })
  if (position.key !== filterKey) {
    setPosition({ key: filterKey, page: 0 })
  }
  return { pageSize, setPageSize, position, setPosition }
}

export function useTablePagination<T>(rows: T[], filterKey: string) {
  return paginate(rows, filterKey, usePaginationControls(filterKey))
}

export function paginate<T>(
  rows: T[],
  filterKey: string,
  controls: ReturnType<typeof usePaginationControls>
) {
  const { pageSize, setPageSize, position, setPosition } = controls
  const limit = pageSize === "all" ? Math.max(1, rows.length) : pageSize
  const pageCount = Math.max(1, Math.ceil(rows.length / limit))
  const page = Math.min(
    position.key === filterKey ? position.page : 0,
    pageCount - 1
  )
  const start = page * limit
  return {
    rows: rows.slice(start, start + limit),
    total: rows.length,
    start,
    end: Math.min(start + limit, rows.length),
    page,
    pageCount,
    pageSize,
    setPage: (next: number) =>
      setPosition({
        key: filterKey,
        page: Math.max(0, Math.min(next, pageCount - 1)),
      }),
    setPageSize: (size: number | "all") => {
      setPageSize(size)
      setPosition({ key: filterKey, page: 0 })
    },
  }
}

type PaginationState = Omit<ReturnType<typeof useTablePagination>, "rows">

export function TablePagination({
  pagination: p,
  label,
}: {
  pagination: PaginationState
  label: string
}) {
  const id = useId()
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
      <Field orientation="horizontal" className="w-auto">
        <FieldLabel htmlFor={id}>Rows per page</FieldLabel>
        <SelectInput
          id={id}
          value={String(p.pageSize)}
          onChange={(value) =>
            p.setPageSize(value === "all" ? "all" : Number(value))
          }
          options={[
            ...[10, 20, 50, 100].map((size) => ({
              value: String(size),
              label: String(size),
            })),
            { value: "all", label: "All" },
          ]}
        />
      </Field>
      <p role="status" className="text-sm text-muted-foreground">
        {p.total ? p.start + 1 : 0}–{p.end} of {p.total} · Page {p.page + 1} of{" "}
        {p.pageCount}
      </p>
      <Pagination aria-label={`${label} pagination`} className="mx-0 w-auto">
        <PaginationContent>
          {[
            {
              text: "First",
              icon: ChevronsLeft,
              page: 0,
              disabled: p.page === 0,
            },
            {
              text: "Previous",
              icon: ChevronLeft,
              page: p.page - 1,
              disabled: p.page === 0,
            },
            {
              text: "Next",
              icon: ChevronRight,
              page: p.page + 1,
              disabled: p.page === p.pageCount - 1,
            },
            {
              text: "Last",
              icon: ChevronsRight,
              page: p.pageCount - 1,
              disabled: p.page === p.pageCount - 1,
            },
          ].map(({ text, icon: Icon, page, disabled }) => (
            <PaginationItem key={text}>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`${text} page`}
                disabled={disabled}
                onClick={() => p.setPage(page)}
              >
                <Icon />
              </Button>
            </PaginationItem>
          ))}
        </PaginationContent>
      </Pagination>
    </div>
  )
}
