import { usePageMeta } from "../../hooks/usePageMeta";

const sections = [
  {
    id: "stored-data",
    title: "What BorrowBox Stores",
    body:
      "BorrowBox stores account details, role selections, booking data, listing data, delivery workflow data, and the operational information required to run the marketplace."
  },
  {
    id: "information-use",
    title: "How Information Is Used",
    body:
      "Your information is used to authenticate your account, connect marketplace participants, calculate bookings and payments, support delivery operations, and protect the platform from abuse and fraud."
  },
  {
    id: "verification-support",
    title: "Verification And Support",
    body:
      "When verification or password-support flows are used, BorrowBox may store supporting metadata and internal notifications so platform operators can help complete those workflows."
  },
  {
    id: "operational-retention",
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
    <section className="bg-[linear-gradient(180deg,#eefbf8_0%,#f7f9fc_100%)]">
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
          <p className="section-kicker">Privacy Policy</p>
          <h1 className="mt-4 text-4xl font-extrabold text-ink sm:text-5xl">
            BorrowBox Privacy
          </h1>
          <p className="mt-3 text-sm font-semibold uppercase tracking-[0.08em] text-muted">
            Last updated: April 2, 2026
          </p>
          <p className="mt-6 max-w-3xl text-base text-muted">
            This page explains how BorrowBox handles the account, booking, delivery, and platform
            data required to operate a trusted peer-to-peer tool rental marketplace.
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
