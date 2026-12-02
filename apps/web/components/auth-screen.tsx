"use client"

import {
  ArrowUpRight,
  Check,
  FileText,
  Package,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@workspace/ui/components/card"
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from "@workspace/ui/components/alert"
import { Toaster } from "@workspace/ui/components/sonner"

export function AuthScreen({
  email,
  configured,
  error,
  busy,
  onLogin,
  onSignOut,
}: {
  email?: string
  configured: boolean
  error: string
  busy: boolean
  onLogin: () => void
  onSignOut: () => void
}) {
  return (
    <>
      <Toaster />
      <main className="grid min-h-svh lg:grid-cols-2">
        <section className="order-last flex flex-col justify-between gap-12 bg-brand p-8 text-brand-foreground sm:p-14 lg:order-first lg:p-16">
          <div className="flex items-center gap-3">
            <Package className="size-8" />
            <div>
              <p className="text-xl font-semibold tracking-tight">SLNP</p>
              <p className="text-xs text-brand-foreground/70">
                Sai Lakshmi Narasimha Packagings
              </p>
            </div>
          </div>
          <div className="mx-auto flex w-full max-w-lg flex-col gap-8 py-6 lg:py-16">
            <div className="flex size-16 items-center justify-center rounded-2xl border border-brand-foreground/25 bg-brand-foreground/10">
              <FileText className="size-8" />
            </div>
            <h1 className="text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl xl:text-6xl">
              Your invoices.
              <br />
              Beautifully in order.
            </h1>
            <p className="max-w-sm text-base leading-relaxed text-brand-foreground/75">
              A quiet workspace for your everyday business. Less time on
              paperwork. More room for what comes next.
            </p>
            <ul className="flex flex-col gap-4 text-sm">
              {[
                "All your customer details, ready to use",
                "Clear calculations, down to the last paisa",
                "One place for every invoice",
              ].map((text) => (
                <li key={text} className="flex items-center gap-3">
                  <Check className="size-4 shrink-0" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-brand-foreground/60">
            Made for the way you work.
          </p>
        </section>
        <section className="order-first flex flex-col items-center justify-center gap-8 p-6 py-14 sm:p-12 lg:order-last">
          <div className="w-full max-w-sm">
            <p className="mb-3 text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              Your invoicing workspace
            </p>
            <h2 className="text-3xl font-bold tracking-tight">
              {email ? "You’re signed in." : "Welcome to Invoicer."}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {email
                ? "Your account needs access to this workspace before you can continue."
                : "Sign in to keep your customers and invoices together."}
            </p>
          </div>
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle>
                {email ? "Access pending" : "Let’s get you settled in"}
              </CardTitle>
              <CardDescription>
                {email ? email : "Use your Google account to continue."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {error && (
                <Alert variant="destructive">
                  <AlertTitle>Unable to continue</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              {!configured ? (
                <Alert>
                  <AlertTitle>Connect your workspace</AlertTitle>
                  <AlertDescription>
                    Supabase configuration is required to sign in.
                  </AlertDescription>
                </Alert>
              ) : email ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Ask the project administrator to authorize this Google
                  account.
                </p>
              ) : (
                <Button
                  size="lg"
                  className="w-full"
                  onClick={onLogin}
                  disabled={busy}
                >
                  Continue with Google
                  <ArrowUpRight data-icon="inline-end" />
                </Button>
              )}
            </CardContent>
            <CardFooter>
              {email ? (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={onSignOut}
                >
                  Use another account
                </Button>
              ) : (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="size-4 shrink-0" />A private
                  workspace. Only you have access.
                </p>
              )}
            </CardFooter>
          </Card>
          <p className="max-w-sm text-center text-xs leading-relaxed text-muted-foreground">
            Simple invoices. Thoughtful details.
          </p>
        </section>
      </main>
    </>
  )
}
