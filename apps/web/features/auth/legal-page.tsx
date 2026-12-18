import { ArrowLeft, Package } from "lucide-react"

const privacy = [
  {
    title: "Google sign-in",
    text: "When you sign in, Google shares your account identifier, email address and basic profile information with Invoicer through Supabase. We use this information to identify your account and connect you to your business workspace.",
  },
  {
    title: "Your business records",
    text: "We store your business details, customer names and addresses, tax identifiers, invoices, payments and purchases in Supabase. We use these records to show your transaction history, calculate totals and generate invoice PDFs. PDFs are generated in your browser.",
  },
  {
    title: "Optional Google Drive access",
    text: "Choosing Save to Google Drive asks Google for permission to manage files you create or open with Invoicer. We check that the Google account matches your sign-in, then use the access token to find or create the Invoicer/Invoices folders and upload the PDF. We label the file with an internal invoice ID so a later export can update it. The token is used in memory for the export.",
  },
  {
    title: "Who can see your data",
    text: "Supabase provides authentication and database hosting. Google provides sign-in and receives the PDF when you export to Drive. Anyone with access to the destination folder or file may be able to read the invoice, including customer details. Check sharing settings before exporting. We do not sell Google user data or use it for advertising.",
  },
  {
    title: "Browser storage",
    text: "Invoicer stores session information in your browser to keep you signed in and uses a cookie to remember your sidebar preference. Sign out when you finish on a shared device.",
  },
  {
    title: "Retention and deletion",
    text: "We keep saved records in your workspace until removed. Cancelling an invoice preserves its history. To request a copy, correction or deletion of your data, contact us below. We may need to verify your identity and retain records where required by law. Deleting workspace records does not remove copies you downloaded or saved to Drive.",
  },
  {
    title: "Disconnecting Google Drive",
    text: (
      <>
        You can remove Invoicer’s access in your{" "}
        <a
          className="underline underline-offset-4"
          href="https://myaccount.google.com/connections"
        >
          Google Account connections
        </a>
        . Existing PDFs stay in your Drive until you delete them. You can
        continue saving invoices in Invoicer without granting Drive access.
      </>
    ),
  },
]

const terms = [
  {
    title: "Using Invoicer",
    text: "By using Invoicer, you agree to these terms. If you use it for a business, you must have permission to act on its behalf. Invoicer helps you manage customers, prepare invoices and track payments and purchases.",
  },
  {
    title: "Account and access",
    text: "Keep your Google account secure and use only workspaces you are authorized to access. Contact us if you suspect someone has used your account without permission.",
  },
  {
    title: "Your records",
    text: (
      <>
        You retain your rights to the records you enter. You give Invoicer
        permission to store, process and export them to provide the features you
        use. Make sure you have permission to enter and share customer
        information. Read our{" "}
        <a className="underline underline-offset-4" href="/privacy">
          Privacy Policy
        </a>{" "}
        for details.
      </>
    ),
  },
  {
    title: "Invoice accuracy and taxes",
    text: "Review customer details, tax identifiers, invoice numbers, GST calculations and totals before sending an invoice or filing a return. You are responsible for the accuracy of your records and for meeting the tax and recordkeeping requirements that apply to your business. Invoicer does not provide tax or legal advice.",
  },
  {
    title: "PDF copies and backups",
    text: "Keep independent backups of important records. A downloaded or exported PDF reflects the invoice at the time of export. Editing or cancelling an invoice does not automatically change existing copies. Exporting again to Google Drive may replace the previous PDF. You control sharing and deletion in Drive.",
  },
  {
    title: "Acceptable use and suspension",
    text: "Do not create fraudulent records, access another person’s data without permission or disrupt the service. We may restrict access to protect users or address misuse. You can stop using Invoicer at any time and contact us to request account closure.",
  },
  {
    title: "Availability and responsibility",
    text: "Invoicer depends on services including Google and Supabase. Interruptions and errors can occur. If an export fails, check your saved invoice and retry. To the extent permitted by law, we are not liable for indirect losses arising from use of the service. These terms do not limit rights that cannot be waived by law.",
  },
]

export function LegalLinks() {
  return (
    <nav
      aria-label="Legal"
      className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground"
    >
      <a
        className="py-2 underline-offset-4 hover:text-foreground hover:underline"
        href="/privacy"
      >
        Privacy Policy
      </a>
      <a
        className="py-2 underline-offset-4 hover:text-foreground hover:underline"
        href="/terms"
      >
        Terms of Service
      </a>
    </nav>
  )
}

export function LegalPage({ page }: { page: "privacy" | "terms" }) {
  const isPrivacy = page === "privacy"
  const title = isPrivacy ? "Privacy Policy" : "Terms of Service"
  const email = import.meta.env.VITE_SUPPORT_EMAIL?.trim()
  return (
    <>
      <title>{`${title} | Invoicer`}</title>
      <header className="bg-brand text-brand-foreground">
        <div className="mx-auto max-w-3xl px-6 py-8 sm:px-10 sm:py-12">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <Package aria-hidden="true" className="size-6" /> Invoicer
          </a>
          <h1 className="mt-10 text-4xl font-bold tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 text-sm text-brand-foreground/85">
            Last updated <time dateTime="2026-12-18">18 December 2026</time>
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-8 px-6 py-10 sm:px-10 sm:py-12">
        <p className="text-lg leading-8">
          {isPrivacy
            ? "Your invoices are saved in Invoicer. A PDF goes to your Google Drive only when you choose to export it."
            : "These terms explain your responsibilities when you create invoices, manage business records and share PDF copies through Invoicer."}
        </p>
        {(isPrivacy ? privacy : terms).map(({ title, text }) => (
          <section key={title}>
            <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
            <p className="mt-2 leading-7 text-muted-foreground">{text}</p>
          </section>
        ))}
        <section className="rounded-xl border bg-muted/40 p-6">
          <h2 className="text-xl font-semibold tracking-tight">
            Contact Invoicer
          </h2>
          <p className="mt-2 leading-7">
            For questions or account requests,{" "}
            {email ? (
              <>
                email{" "}
                <a
                  className="break-all underline underline-offset-4"
                  href={`mailto:${email}`}
                >
                  {email}
                </a>
              </>
            ) : (
              "use the support email listed for Invoicer on Google’s consent screen"
            )}
            . Include your sign-in email and leave out customer records and
            passwords.
          </p>
        </section>
      </main>
      <footer className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 border-t px-6 py-6 sm:px-10">
        <a
          className="inline-flex items-center gap-2 text-sm font-medium hover:underline"
          href="/"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Invoicer
        </a>
        <LegalLinks />
      </footer>
    </>
  )
}
