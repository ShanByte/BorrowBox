import { usePageMeta } from "../../hooks/usePageMeta";

const sections = [
  {
    id: "platform-use",
    title: "Platform Use",
    body:
      "BorrowBox connects renters, owners, delivery agents, and administrators through one platform for tool rentals. You are responsible for keeping your account details accurate and for using the platform lawfully."
  },
  {
    id: "bookings-listings",
    title: "Bookings And Listings",
    body:
      "Owners must provide truthful listing details, clear photos, and accurate pricing. Renters are responsible for returning rented tools in the agreed condition and within the agreed rental window."
  },
  {
    id: "payments-deposits",
    title: "Payments And Deposits",
    body:
      "BorrowBox may collect rental charges, delivery fees, platform fees, deposits, refunds, and subscription payments through the configured payment gateway. Charges shown during checkout are the operative charges for that booking."
  },
  {
    id: "safety-account-actions",
    title: "Safety And Account Actions",
    body:
      "BorrowBox may freeze accounts, reject content, or disable platform access where required for abuse prevention, safety, fraud review, or compliance with law and platform rules."
  }
];

export function TermsPage() {
  usePageMeta({
    title: "Terms and Conditions",
    description: "Review the BorrowBox Terms and Conditions before creating an account.",
    path: "/terms"
  });

  return (
    <section className="bg-[linear-gradient(180deg,#f0fbf7_0%,#f7f9fc_100%)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:px-8">
        <aside className="lg:sticky lg:top-28 lg:h-fit">
          <div className="rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-white p-5 shadow-card">
            <p className="section-kicker">Contents</p>
            <div className="mt-5 space-y-3">
              {sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block text-sm font-semibold text-muted transition hover:text-accent"
                >
                  {section.title}
                </a>
              ))}
            </div>
          </div>
        </aside>

        <article className="rounded-[28px] border border-[rgba(15,42,71,0.08)] bg-white px-6 py-8 shadow-card sm:px-8 sm:py-10">
          <p className="section-kicker">Terms and Conditions</p>
          <h1 className="mt-4 text-4xl font-extrabold text-ink sm:text-5xl">BorrowBox Terms</h1>
          <p className="mt-3 text-sm font-semibold uppercase tracking-[0.08em] text-muted">
            Last updated: April 2, 2026
          </p>
          <p className="mt-6 max-w-3xl text-base text-muted">
            These terms explain the operational rules for using BorrowBox as a renter, owner,
            delivery agent, or administrator. This is a practical platform summary and not a
            substitute for formal legal advice.
          </p>

          <div className="mt-10 space-y-10">
            {sections.map((section, index) => (
              <section key={section.id} id={section.id}>
                {index > 0 && <div className="mb-10 border-t border-[rgba(15,42,71,0.08)]" />}
                <h2 className="text-2xl font-extrabold text-ink">{section.title}</h2>
                <p className="mt-4 text-base text-muted">{section.body}</p>
              </section>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
