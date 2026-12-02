"use client"

import {
  FileText,
  Users,
  Settings,
  Package,
  Sun,
  Moon,
  LogOut,
  X,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@workspace/ui/components/button"
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@workspace/ui/components/sidebar"

export function SidebarToggle() {
  const { isMobile, openMobile, open } = useSidebar()
  return (
    <SidebarTrigger
      aria-label="Toggle sidebar"
      aria-expanded={isMobile ? openMobile : open}
    />
  )
}

export function AppSidebar({
  page,
  email,
  onNavigate,
  onSignOut,
}: {
  page: string
  email?: string
  onNavigate: (page: string) => boolean
  onSignOut: () => void
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const { setOpenMobile } = useSidebar()
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="py-4">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-card">
            <Package className="size-5" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="font-semibold tracking-tight">SLNP</p>
            <p className="truncate text-xs text-muted-foreground">
              Business workspace
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto md:hidden"
            aria-label="Close navigation"
            onClick={() => setOpenMobile(false)}
          >
            <X />
          </Button>
        </div>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <nav aria-label="Main navigation">
            <SidebarMenu className="gap-1">
              {[
                { key: "invoices", label: "Invoices", icon: FileText },
                { key: "customers", label: "Customers", icon: Users },
                { key: "settings", label: "Settings", icon: Settings },
              ].map(({ key, label, icon: Icon }) => (
                <SidebarMenuItem key={key}>
                  <SidebarMenuButton
                    type="button"
                    isActive={page === key}
                    aria-current={page === key ? "page" : undefined}
                    aria-label={label}
                    tooltip={label}
                    onClick={() => {
                      if (onNavigate(key)) setOpenMobile(false)
                    }}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="pb-4">
        <p className="truncate px-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          {email}
        </p>
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              aria-label="Toggle color theme"
              tooltip="Appearance"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              {resolvedTheme === "dark" ? <Sun /> : <Moon />}
              <span>Appearance</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              aria-label="Sign out"
              tooltip="Sign out"
              onClick={onSignOut}
            >
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
