import { createClient } from "@supabase/supabase-js"
import { renderInvoicePdf } from "@/lib/pdf/render"
import { pdfFilename } from "@/lib/pdf/format"
import type { PdfInvoice } from "@/lib/pdf/invoice-document"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const headers = {
  "Cache-Control": "private, no-store",
  Vary: "Authorization",
  "X-Content-Type-Options": "nosniff",
}
const failure = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers })

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = request.headers
    .get("Authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return failure("Sign in to download invoices.", 401)
  const { id } = await params
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
    return failure("Invoice not found.", 404)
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
    // One nested read preserves a consistent invoice snapshot; RLS enforces owner access.
    const { data, error } = await db
      .from("invoices")
      .select("*, invoice_items(*)")
      .eq("id", id)
      .maybeSingle()
    if (error) return failure("Unable to load this invoice.", 500)
    if (!data) return failure("Invoice not found.", 404)
    const bytes = await renderInvoicePdf(data as PdfInvoice)
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${pdfFilename(data.invoice_number)}"`,
      },
    })
  } catch {
    return failure("Unable to generate this PDF. Please try again.", 500)
  }
}
