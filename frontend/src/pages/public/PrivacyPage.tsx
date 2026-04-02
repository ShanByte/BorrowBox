import { LegalDocumentLayout } from "../../components/public/LegalDocumentLayout";
import { usePageMeta } from "../../hooks/usePageMeta";

const sections = [
  {
    id: "information-collected",
    title: "What Information BorrowBox Collects",
    paragraphs: [
      "BorrowBox collects the account and operational information required to run a peer-to-peer tool rental marketplace. This can include name, email, phone number, selected roles, listing details, booking data, delivery workflow data, moderation history, and payment-related metadata.",
      "Depending on the features you use, BorrowBox may also process saved addresses, KYC materials, support request context, notification records, and proof items created during pickup, delivery, return, or dispute workflows."
    ],
    bullets: [
      "Account information helps BorrowBox identify you and secure your access.",
      "Listing and booking information powers discovery, checkout, order management, and support.",
      "Operational logs help BorrowBox investigate issues, enforce rules, and maintain marketplace trust."
    ]
  },
  {
    id: "how-information-is-used",
    title: "How BorrowBox Uses Your Information",
    paragraphs: [
      "BorrowBox uses information to authenticate accounts, display relevant marketplace data, connect renters with owners, assign delivery tasks, process payments, manage subscriptions, and send important platform notifications.",
      "The same information may also be used for fraud prevention, abuse detection, moderation review, audit logging, dispute resolution, service improvement, and compliance with applicable legal or payment-provider requirements."
    ],
    bullets: [
      "Account and role data determine which workspace features you can access.",
      "Booking and delivery data keep timelines, addresses, and handoffs coordinated.",
      "Trust and moderation data help BorrowBox approve listings, review KYC, and investigate suspicious activity."
    ]
  },
  {
    id: "sharing-visibility",
    title: "How Information Is Shared Or Made Visible",
    paragraphs: [
      "BorrowBox shares only the information that is operationally necessary for a given workflow. For example, renters need enough listing detail to make a booking decision, owners need booking information to fulfill a rental, and delivery participants need the details required to complete assigned handoffs.",
      "Administrators and support operators may access relevant data when reviewing approvals, disputes, reports, payment issues, safety incidents, or compliance questions."
    ],
    bullets: [
      "Public listing pages may display tool, owner, category, rating, and location-related information needed for marketplace browsing.",
      "Private operational data may be visible only to the users directly involved in a booking or to authorized platform staff.",
      "BorrowBox may share required payment or infrastructure data with service providers that support the platform."
    ]
  },
  {
    id: "verification-security",
    title: "Verification, Security, And Access Protection",
    paragraphs: [
      "BorrowBox uses verification workflows, access controls, and session management to help protect user accounts and sensitive operations. Verification information may be processed when you submit KYC documents, request password help, or complete account confirmation steps.",
      "No online platform can guarantee absolute security, but BorrowBox limits access to operational data based on role, workflow need, and platform administration responsibilities."
    ],
    bullets: [
      "Verification data may be reviewed to approve, reject, or re-check access to protected features.",
      "Audit and login-related information may be retained to investigate misuse or account compromise.",
      "BorrowBox may update security controls over time as the platform evolves."
    ]
  },
  {
    id: "retention-and-records",
    title: "Retention, Audit Trails, And Operational Records",
    paragraphs: [
      "BorrowBox may retain account history, transaction events, moderation outcomes, notification records, delivery proofs, and dispute data for as long as reasonably required to operate the service, investigate issues, comply with obligations, or support users.",
      "Retention periods may vary depending on the type of information, the role it plays in platform integrity, and any active legal, safety, fraud, or payment review requirements."
    ],
    bullets: [
      "Completed booking records may remain available for support, reconciliation, and dispute handling.",
      "Moderation and audit records may be stored longer than standard session data where trust review requires it.",
      "BorrowBox may remove or anonymize data when it is no longer operationally necessary, subject to platform and legal requirements."
    ]
  },
  {
    id: "choices-and-contact",
    title: "Your Choices, Questions, And Privacy Requests",
    paragraphs: [
      "You can update parts of your account profile directly inside BorrowBox, and you may contact platform support if you need help understanding how a workflow affects your data. Some data may remain necessary for basic platform operation even if you change optional profile details.",
      "If you have concerns about privacy, verification records, support handling, or operational visibility, you should raise them through BorrowBox support so the issue can be reviewed in context."
    ],
    bullets: [
      "Keep account details accurate so bookings, notifications, and delivery coordination remain reliable.",
      "Review the Terms page alongside this policy to understand how data handling connects to marketplace rules.",
      "This policy is a product-facing summary and not a substitute for formal legal advice."
    ]
  }
] as const;

export function PrivacyPage() {
  usePageMeta({
    title: "Privacy Policy",
    description: "Review the BorrowBox Privacy Policy before creating an account.",
    path: "/privacy"
  });

  return (
    <LegalDocumentLayout
      eyebrow="Privacy Policy"
      title="BorrowBox Privacy For Accounts, Bookings, Delivery Workflows, And Trust Operations"
      lastUpdated="April 3, 2026"
      description="This policy explains how BorrowBox handles the information required to run a trusted hyperlocal tool rental marketplace. It focuses on the account, booking, delivery, moderation, and support data that make the platform work in practice."
      sections={sections}
    />
  );
}
