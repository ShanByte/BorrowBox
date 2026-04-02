import { usePageMeta } from "../../hooks/usePageMeta";

const sections = [
  {
    title: "What BorrowBox Stores",
    body:
      "BorrowBox stores account details, role selections, booking data, listing data, delivery workflow data, and the operational information required to run the marketplace."
  },
  {
    title: "How Information Is Used",
    body:
      "Your information is used to authenticate your account, connect marketplace participants, calculate bookings and payments, support delivery operations, and protect the platform from abuse and fraud."
  },
  {
    title: "Verification And Support",
    body:
      "When verification or password-support flows are used, BorrowBox may store supporting metadata and internal notifications so platform operators can help complete those workflows."
  },
  {
    title: "Operational Retention",
    body:
      "BorrowBox may retain audit trails, moderation records, and transaction histories when required for support, payments, safety review, compliance, or dispute handling."
  }
];

export function PrivacyPage() {
  usePageMeta({
    title: "Privacy Policy",
    description: "Review the BorrowBox Privacy Policy before creating an account.",
    path: "/privacy"
  });

  return (
    <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-[32px] border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Privacy Policy
        </p>
        <h1 className="mt-3 text-4xl font-black text-slate-950">BorrowBox Privacy</h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">
          This page summarizes how BorrowBox handles the account, booking, delivery, and platform
          data needed to operate a peer-to-peer tool rental marketplace.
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
