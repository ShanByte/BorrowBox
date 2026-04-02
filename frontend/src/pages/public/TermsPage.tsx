import { usePageMeta } from "../../hooks/usePageMeta";

const sections = [
  {
    title: "Platform Use",
    body:
      "BorrowBox connects renters, owners, delivery agents, and administrators through one platform for tool rentals. You are responsible for keeping your account details accurate and for using the platform lawfully."
  },
  {
    title: "Bookings And Listings",
    body:
      "Owners must provide truthful listing details, clear photos, and accurate pricing. Renters are responsible for returning rented tools in the agreed condition and within the agreed rental window."
  },
  {
    title: "Payments And Deposits",
    body:
      "BorrowBox may collect rental charges, delivery fees, platform fees, deposits, refunds, and subscription payments through the configured payment gateway. Charges shown during checkout are the operative charges for that booking."
  },
  {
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
    <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-[32px] border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Terms and Conditions
        </p>
        <h1 className="mt-3 text-4xl font-black text-slate-950">BorrowBox Terms</h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">
          These terms explain the basic rules for using BorrowBox as a renter, owner, delivery
          agent, or administrator. They are written here as a practical platform summary rather
          than a substitute for formal legal advice.
        </p>

        <div className="mt-10 space-y-5">
          {sections.map((section) => (
            <article key={section.title} className="rounded-[28px] border border-slate-200 bg-slate-50 p-6">
              <h2 className="text-xl font-semibold text-slate-950">{section.title}</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">{section.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
