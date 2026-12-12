import type { UseQueryResult } from "@tanstack/react-query"

type QueryState = Pick<
  UseQueryResult,
  "data" | "error" | "isFetching" | "isPaused" | "refetch"
>

export function QueryStatus({
  queries,
  label,
}: {
  queries: QueryState[]
  label: string
}) {
  const failed = queries.filter((query) => query.error)
  if (failed.length) {
    const cached = failed.every((query) => query.data !== undefined)
    return (
      <p role="alert">
        {cached
          ? `Showing cached ${label}. Refresh failed.`
          : `Unable to load ${label}.`}{" "}
        {failed[0]?.error?.message}{" "}
        <button onClick={() => failed.forEach((query) => void query.refetch())}>
          Retry
        </button>
      </p>
    )
  }
  if (queries.some((query) => query.isPaused))
    return <p role="status">Waiting for a connection to refresh {label}.</p>
  if (queries.some((query) => query.data === undefined))
    return <p role="status">Loading {label}…</p>
  if (queries.some((query) => query.isFetching))
    return <p role="status">Refreshing {label}…</p>
  return null
}
