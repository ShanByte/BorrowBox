import { LegalDocumentLayout } from "../../components/public/LegalDocumentLayout";
import { usePageMeta } from "../../hooks/usePageMeta";

const sections = [
  {
    id: "account-eligibility",
    title: "Account Eligibility And Responsible Use",
    paragraphs: [
      "BorrowBox is designed for renters, tool owners, delivery participants, and approved administrators who need one operational platform for local rentals. By using the service, you confirm that the information you provide is accurate, current, and legally yours to submit.",
      "You are responsible for maintaining the confidentiality of your login, using the correct role for the actions you perform, and avoiding any activity that interferes with marketplace trust, platform safety, or lawful operation."
    ],
    bullets: [
      "Do not create misleading accounts, impersonate another person, or submit false verification details.",
      "Do not use BorrowBox to list prohibited items, unsafe equipment, or tools you are not authorized to rent out.",
      "Do not attempt to bypass platform controls, payments, moderation, or delivery safeguards."
    ]
  },
  {
    id: "listings-bookings",
    title: "Listings, Availability, And Booking Commitments",
    paragraphs: [
      "Owners are responsible for accurate listing titles, condition details, pricing, images, and any other information shown to renters before checkout. Listings should reflect the real state of the tool and the actual availability the owner intends to honor.",
      "Renters are responsible for reviewing the listing carefully before booking, selecting appropriate dates or durations, and using the equipment in a lawful and safe manner during the rental period."
    ],
    bullets: [
      "Owners should keep tool descriptions, pricing, and delivery options accurate before a listing is made live.",
      "Renters should verify deposit amounts, delivery charges, and return expectations before confirming a booking.",
      "BorrowBox may limit, pause, or remove listings that are misleading, incomplete, unsafe, or repeatedly disputed."
    ]
  },
  {
    id: "payments-fees",
    title: "Payments, Deposits, Refunds, And Platform Charges",
    paragraphs: [
      "BorrowBox may collect rental payments, security deposits, delivery fees, penalties, refunds, and subscription charges through the configured payment provider. The amounts shown in the booking flow are the operative amounts for that transaction unless a later approved adjustment is required under platform rules.",
      "Deposits are not the same as rental charges. A deposit may be held, adjusted, or partially returned depending on the condition of the tool, approved dispute outcomes, and any applicable late fees or damage findings."
    ],
    bullets: [
      "Platform fees and payment processing may apply where shown during checkout or account purchase flows.",
      "Refund timing may depend on payment-provider processing windows rather than instant platform action alone.",
      "BorrowBox may pause payouts or refunds while disputes, fraud checks, or compliance reviews are active."
    ]
  },
  {
    id: "delivery-handoffs",
    title: "Delivery, Pickup, Return, And Handoff Proof",
    paragraphs: [
      "Where delivery is available, BorrowBox may coordinate pickup, delivery, return, OTP handoffs, and proof-of-completion steps. Delivery participants must follow the assigned workflow and record the platform-required proof before a job is treated as complete.",
      "Renters and owners are responsible for being available at the agreed handoff window, keeping address details accurate, and cooperating with confirmation steps such as OTP, proof images, or in-app status updates."
    ],
    bullets: [
      "A missed handoff may result in delays, reattempt fees, or booking-impact decisions depending on the circumstances.",
      "A delivery update inside the platform may be treated as the official operational record of the handoff status.",
      "BorrowBox may reassign or cancel a delivery workflow if the assigned agent, renter, or owner is unavailable or non-compliant."
    ]
  },
  {
    id: "trust-safety",
    title: "Trust, Verification, Moderation, And Enforcement",
    paragraphs: [
      "BorrowBox may require KYC, account verification, moderation review, or other trust checks before certain features are available. Verification does not guarantee performance by another user, but it helps maintain a safer and more accountable marketplace.",
      "The platform may restrict content, reject listings, suspend access, reverse approvals, or freeze operational actions where needed for fraud prevention, abuse review, safety response, policy enforcement, or legal compliance."
    ],
    bullets: [
      "BorrowBox may review activity logs, listing submissions, payment events, disputes, and support interactions as part of trust enforcement.",
      "Repeated cancellations, unsafe behavior, document issues, or suspicious payment activity may lead to account limitations.",
      "Admin enforcement actions may be immediate where delay would create risk to users or the marketplace."
    ]
  },
  {
    id: "liability-support",
    title: "Operational Limits, Disputes, And Support",
    paragraphs: [
      "BorrowBox operates the marketplace workflow, but tool condition, lawful use, physical handling, and on-ground behavior still depend on the participants involved in each rental. Users should apply reasonable care and independent judgment, especially when renting specialized or potentially hazardous equipment.",
      "Support, moderation, and dispute handling are intended to help resolve issues fairly, but platform decisions may depend on the evidence available, the booking record, and the internal trust and safety rules active at the time."
    ],
    bullets: [
      "Keep communication, proof images, and booking updates inside BorrowBox whenever possible so the support record remains complete.",
      "Disputes should be raised promptly after the problem becomes visible.",
      "These terms are an operational summary for the product and do not replace formal legal advice specific to your situation."
    ]
  }
] as const;

export function TermsPage() {
  usePageMeta({
    title: "Terms and Conditions",
    description: "Review the BorrowBox Terms and Conditions before creating an account.",
    path: "/terms"
  });

  return (
    <LegalDocumentLayout
      eyebrow="Terms And Conditions"
      title="BorrowBox Terms For Renting, Listing, Delivery, And Marketplace Use"
      lastUpdated="April 3, 2026"
      description="These terms explain the operating rules for using BorrowBox as a renter, owner, delivery participant, or administrator. They are written to help users understand how the marketplace behaves in practice, what responsibilities each role carries, and how BorrowBox may act to protect trust and safety."
      sections={sections}
    />
  );
}
