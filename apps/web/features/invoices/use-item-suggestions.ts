import { useInfiniteQuery } from "@tanstack/react-query"
import { useBusinessId } from "@/features/workspace/workspace-shell"
import { keys } from "@/features/workspace/queries"
import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import type { Item } from "@/lib/invoice"

export type ItemSuggestion = Item & {
  invoice_number: string
  invoice_date: string
}
const PAGE_SIZE = 25
export function useItemSuggestions(
  customer: string,
  field: "title" | "description",
  query: string,
  enabled: boolean
) {
  const businessId = useBusinessId()
  const search = query.trim()
  const [debounced, setDebounced] = useState("")
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 250)
    return () => clearTimeout(timer)
  }, [search])
  const ready = Boolean(enabled && customer && search && debounced === search)
  const result = useInfiniteQuery({
    queryKey: [...keys.history(businessId), customer, field, search],
    enabled: ready,
    initialPageParam: 0,
    queryFn: async ({ pageParam: offset, signal }) => {
      const { data, error } = await supabase!
        .rpc("search_invoice_items", {
          p_customer_id: customer,
          p_field: field,
          p_query: search,
          p_offset: offset,
          p_limit: PAGE_SIZE,
        })
        .abortSignal(signal)
      if (error) throw error
      return ((data || []) as ItemSuggestion[]).map((row) => ({
        ...row,
        quantity: String(row.quantity),
        unit_price: String(row.unit_price),
      }))
    },
    getNextPageParam: (last, pages) =>
      last.length === PAGE_SIZE ? pages.length * PAGE_SIZE : undefined,
  })
  return {
    rows: result.data?.pages.flat() ?? [],
    loading: Boolean(
      enabled && customer && search && (!ready || result.isFetching)
    ),
    error: result.isError,
    more: result.hasNextPage,
    loadMore: () => void result.fetchNextPage(),
    retry: () =>
      result.isFetchNextPageError
        ? void result.fetchNextPage()
        : void result.refetch(),
  }
}
