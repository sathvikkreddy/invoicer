import {
  useSuspenseQuery,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { membershipQuery, profileQuery, createQueryClient } from "./queries"
import { QueryStatus } from "@/components/query-status"
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import { useNavigate, useLocation } from "react-router"
import type { User } from "@supabase/supabase-js"
import { SidebarInset, SidebarProvider } from "@workspace/ui/components/sidebar"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Toaster } from "@workspace/ui/components/sonner"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { supabase } from "@/lib/supabase"
import type { Business } from "@/lib/invoice"
import { AppSidebar } from "./app-sidebar"
import { BusinessSetup } from "@/features/settings/business-setup"
import { AuthScreen } from "@/features/auth/auth-screen"
import { InvoiceListProvider } from "@/features/invoices/invoice-list-state"
import { CustomerListProvider } from "@/features/customers/customer-list-state"
import { useDraftNavigation } from "./draft-navigation"
import { useWorkspaceAction } from "./workspace-action"

const WorkspaceContext = createContext<string | null>(null)

export function useBusinessId() {
  const id = useContext(WorkspaceContext)
  if (!id) throw new Error("Workspace provider is missing.")
  return id
}

export function useBusiness() {
  return useSuspenseQuery(profileQuery(useBusinessId())).data
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(
    supabase ? undefined : null
  )
  useEffect(() => {
    const subscription = supabase?.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription?.data.subscription.unsubscribe()
  }, [])
  if (user === undefined) return <WorkspaceLoading />
  return (
    <SessionWorkspace key={user?.id ?? "signed-out"} user={user}>
      {children}
    </SessionWorkspace>
  )
}

function SessionWorkspace(props: { user: User | null; children: ReactNode }) {
  const [client] = useState(createQueryClient)
  return (
    <QueryClientProvider client={client}>
      <UserWorkspace {...props} />
    </QueryClientProvider>
  )
}

function UserWorkspace({
  user,
  children,
}: {
  user: User | null
  children: ReactNode
}) {
  const navigate = useNavigate()
  const { busy, error, run } = useWorkspaceAction()
  const client = useQueryClient()
  const membership = useQuery(membershipQuery(user?.id))
  const setup = useMutation({
    mutationFn: async (values: Business) => {
      const current = await client.fetchQuery({
        ...membershipQuery(user?.id),
        staleTime: 0,
      })
      if (current) return current
      const { data, error } = await supabase!.rpc("create_business", {
        p_business: values,
      })
      if (error) throw error
      return data as string
    },
    onSuccess: (businessId) =>
      client.setQueryData(membershipQuery(user?.id).queryKey, businessId),
  })
  const id = membership.data ?? ""
  const profile = useQuery(profileQuery(id))
  if (user && membership.isLoadingError)
    return <QueryStatus queries={[membership]} label="workspace" />
  if (user && membership.isPending) return <WorkspaceLoading />
  if (user && membership.data === null)
    return (
      <BusinessSetup
        busy={busy}
        error={error}
        onSignOut={() => void supabase!.auth.signOut()}
        onCreate={async (values) => {
          await run(async () => {
            await setup.mutateAsync(values)
            navigate("/invoices", { replace: true })
          })
        }}
      />
    )
  if (!user)
    return (
      <AuthScreen
        email={undefined}
        configured={Boolean(supabase)}
        error={error}
        busy={busy}
        onSignOut={() => {
          void supabase!.auth.signOut()
        }}
        onLogin={() =>
          void run(async () => {
            const { error } = await supabase!.auth.signInWithOAuth({
              provider: "google",
              options: {
                redirectTo: window.location.origin,
                queryParams: { prompt: "select_account" },
              },
            })
            if (error) throw error
          })
        }
      />
    )
  if (!profile.data) return <QueryStatus queries={[profile]} label="business" />
  return (
    <WorkspaceContext.Provider key={id} value={id}>
      <WorkspaceContent businessName={profile.data.name} email={user.email}>
        <QueryStatus queries={[membership, profile]} label="business" />
        {children}
      </WorkspaceContent>
    </WorkspaceContext.Provider>
  )
}

function WorkspaceContent({
  children,
  email,
  businessName,
}: {
  children: ReactNode
  email?: string
  businessName: string
}) {
  const section = useLocation().pathname.split("/")[1] ?? null
  const { confirmNavigation } = useDraftNavigation()
  return (
    <div className="min-h-svh bg-background">
      <Toaster />
      <TooltipProvider>
        <SidebarProvider
          style={{ "--sidebar-width": "14rem" } as React.CSSProperties}
        >
          <AppSidebar
            page={section}
            businessName={businessName}
            email={email}
            onSignOut={() => {
              if (confirmNavigation("Discard changes and sign out?")) {
                void supabase!.auth.signOut()
              }
            }}
          />
          <SidebarInset className="min-w-0">
            <InvoiceListProvider>
              <CustomerListProvider>{children}</CustomerListProvider>
            </InvoiceListProvider>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
    </div>
  )
}

function WorkspaceLoading() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-10">
      <Skeleton className="h-12 w-48" />
      <Skeleton className="h-64 w-full" />
      <p className="text-sm text-muted-foreground">Loading your workspace…</p>
    </main>
  )
}
