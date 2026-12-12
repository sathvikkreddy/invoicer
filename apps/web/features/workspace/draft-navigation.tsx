import { useBlocker, useBeforeUnload } from "react-router"
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"

const DraftNavigationContext = createContext<{
  confirmNavigation: (message?: string) => boolean
  setDraft: (owner: symbol, dirty: boolean) => void
} | null>(null)

export function DraftNavigationProvider({ children }: { children: ReactNode }) {
  const draft = useRef<symbol | null>(null)

  const confirmNavigation = useCallback(
    (message = "Discard your unsaved changes?") =>
      !draft.current || window.confirm(message),
    []
  )

  const setDraft = useCallback((owner: symbol, dirty: boolean) => {
    if (dirty) draft.current = owner
    else if (draft.current === owner) draft.current = null
  }, [])

  const blocker = useBlocker(useCallback(() => Boolean(draft.current), []))
  useLayoutEffect(() => {
    if (blocker.state !== "blocked") return
    if (confirmNavigation()) blocker.proceed()
    else blocker.reset()
  }, [blocker, confirmNavigation])
  useBeforeUnload(
    useCallback((event) => {
      if (draft.current) {
        event.preventDefault()
        event.returnValue = ""
      }
    }, [])
  )
  return (
    <DraftNavigationContext.Provider value={{ confirmNavigation, setDraft }}>
      {children}
    </DraftNavigationContext.Provider>
  )
}

export function useDraftNavigation() {
  const navigation = useContext(DraftNavigationContext)
  if (!navigation) throw new Error("Draft navigation provider is missing.")
  return navigation
}

export function useDraft(initiallyDirty = false) {
  const { setDraft } = useDraftNavigation()
  const [dirty, setDirtyState] = useState(initiallyDirty)
  const dirtyRef = useRef(initiallyDirty)
  const [owner] = useState(() => Symbol())
  const active = useRef(false)

  useLayoutEffect(() => {
    active.current = true
    setDraft(owner, dirtyRef.current)
    return () => {
      active.current = false
      setDraft(owner, false)
    }
  }, [owner, setDraft])

  function setDirty(value: boolean) {
    if (!active.current) return
    dirtyRef.current = value
    setDirtyState(value)
    setDraft(owner, value)
  }

  return { dirty, setDirty, isActive: () => active.current }
}
