import { useState } from "react"
import { toast } from "sonner"

export function useWorkspaceAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError("")
    try {
      await action()
    } catch (e) {
      const message = (e as Error).message || "Something went wrong"
      setError(message)
      toast.error(message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}
