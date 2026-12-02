import { createClient } from "@supabase/supabase-js"
import { renderInvoicePdf } from "@/lib/pdf/render"
import { previewInvoice } from "@/lib/pdf/preview"
import type { Business } from "@/lib/invoice"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const headers = {
  "Cache-Control": "private, no-store",
  Vary: "Authorization",
  "X-Content-Type-Options": "nosniff",
}
const failure = (error: string, status: number) =>
  Response.json({ error }, { status, headers })

export async function POST(request: Request) {
  const token = request.headers
    .get("Authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return failure("Sign in to preview invoices.", 401)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key)
    return failure("The invoice service is not configured.", 503)
  const db = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
  try {
    const { data: auth, error: authError } = await db.auth.getUser(token)
    if (authError || !auth.user)
      return failure("Your session expired. Sign in again.", 401)
    // Business RLS restricts this read to the workspace owner; no writes or sequence allocation.
    const { data: business, error } = await db
      .from("business")
      .select("*")
      .maybeSingle()
    if (error) return failure("Unable to load seller details.", 500)
    if (!business)
      return failure("You do not have access to this workspace.", 403)
    // Resource limits protect the renderer. Required fields/ranges are deliberately not validated.
    const body = await request.text()
    if (body.length > 1000000) return failure("This preview is too large.", 413)
    let draft
    try {
      draft = JSON.parse(body)
    } catch {
      return failure("Unable to read this preview.", 400)
    }
    if (!draft || typeof draft !== "object" || Array.isArray(draft))
      return failure("Unable to read this preview.", 400)
    if (Array.isArray(draft.items) && draft.items.length > 500)
      return failure("This preview has too many items.", 413)
    const bytes = await renderInvoicePdf(
      previewInvoice(draft, business as Business)
    )
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="invoice-preview.pdf"',
      },
    })
  } catch {
    return failure("Unable to generate this preview. Please try again.", 500)
  }
}
