"use client"
import { useCallback, useEffect, useRef, useState } from "react"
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
  const search = query.trim(),
    key = JSON.stringify([customer, field, search])
  const [result, setResult] = useState<{
    key: string
    rows: ItemSuggestion[]
    more: boolean
    error: boolean
    loading: boolean
  } | null>(null)
  const request = useRef<AbortController | null>(null)
  const fetchRows = useCallback(
    async (offset: number) => {
      request.current?.abort()
      const controller = new AbortController()
      request.current = controller
      setResult((previous) => ({
        key,
        rows: offset && previous?.key === key ? previous.rows : [],
        more: false,
        error: false,
        loading: true,
      }))
      const { data, error } = await supabase!
        .rpc("search_invoice_items", {
          p_customer_id: customer,
          p_field: field,
          p_query: search,
          p_offset: offset,
          p_limit: PAGE_SIZE,
        })
        .abortSignal(controller.signal)
      if (controller.signal.aborted) return
      const rows = ((data || []) as ItemSuggestion[]).map((row) => ({
        ...row,
        quantity: String(row.quantity),
        unit_price: String(row.unit_price),
      }))
      setResult((previous) => ({
        key,
        rows: [
          ...(offset && previous?.key === key ? previous.rows : []),
          ...rows,
        ],
        more: error ? Boolean(offset) : rows.length === PAGE_SIZE,
        error: Boolean(error),
        loading: false,
      }))
    },
    [customer, field, search, key]
  )
  useEffect(() => {
    if (!enabled || !customer || !search) return
    const timer = setTimeout(() => void fetchRows(0), 250)
    return () => {
      clearTimeout(timer)
      request.current?.abort()
    }
  }, [enabled, customer, search, fetchRows])
  const current = result?.key === key ? result : null
  return {
    rows: current?.rows || [],
    loading: current?.loading ?? Boolean(enabled && customer && search),
    error: current?.error || false,
    more: current?.more || false,
    loadMore: () => void fetchRows(current?.rows.length || 0),
    retry: () => void fetchRows(current?.rows.length || 0),
  }
}
