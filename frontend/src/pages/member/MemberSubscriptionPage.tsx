import { ArrowRight, BadgeCheck, Sparkles, Star, Wallet } from "lucide-react";
import { Link } from "react-router-dom";

import {
  WorkspaceHero,
  WorkspaceMetricCard,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
import { useAuthStore } from "../../store/authStore";
import { RenterSubscriptionPage } from "./RenterSubscriptionPage";

export function MemberSubscriptionPage() {
  const user = useAuthStore((state) => state.user);
  const hasRenterRole = user?.roles.includes("RENTER") ?? false;

  if (hasRenterRole) {
    return <RenterSubscriptionPage />;
  }

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="BorrowBox Plus"
        title="Activate Plus from the same account once renter access is enabled."
        description="BorrowBox Plus removes renter-side platform fees on eligible bookings. If this account only has owner or delivery access today, add the renter role first and then come back here to start the membership."
        tone="gold"
        actions={
          <Link
            to="/app/account"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-primary transition-all hover:-translate-y-0.5 hover:bg-[#f7f9fc]"
          >
            Open account settings
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
        stats={[
          {
            label: "Current roles",
            value: String(user?.roles.length ?? 0),
            detail: "This account can hold multiple customer-facing roles"
          },
          {
            label: "Renter access",
            value: "Required",
            detail: "Needed before Plus checkout can begin"
          }
        ]}
      />

      <div className="grid gap-5 md:grid-cols-3">
        <WorkspaceMetricCard
          title="Fee waivers"
          value="0% renter fee"
          description="Plus removes renter-side platform fees on eligible tool bookings."
          icon={Wallet}
          accent="gold"
        />
        <WorkspaceMetricCard
          title="Same account"
          value="One login"
          description="You do not need a separate account. Add the renter role to this same profile."
          icon={BadgeCheck}
          accent="success"
        />
        <WorkspaceMetricCard
          title="Fast upgrade"
          value="2 steps"
          description="Add the renter role, then return here to purchase BorrowBox Plus."
          icon={Sparkles}
          accent="accent"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <WorkspacePanel
          kicker="What to do next"
          title="Unlock Plus from the customer workspace"
          description="The Plus plan is tied to renter activity, because it waives the renter platform fee on future bookings."
        >
          <div className="space-y-4 rounded-card bg-slate-50 p-5 text-sm text-muted">
            <p>1. Use the left sidebar and choose <strong className="text-ink">Add a New Role</strong>.</p>
            <p>2. Enable <strong className="text-ink">Rent Tools</strong> for this same account.</p>
            <p>3. Return to this Subscriptions page and start the Plus checkout.</p>
          </div>

          <Link
            to="/app/account"
            className="mt-5 inline-flex items-center gap-2 rounded-xl border-2 border-accent px-4 py-3 text-sm font-semibold text-accent transition-all hover:bg-accent hover:text-white"
          >
            <Star className="h-4 w-4" />
            Review account and roles
          </Link>
        </WorkspacePanel>

        <WorkspacePanel
          kicker="Why Plus"
          title="Built for frequent renters"
          description="Owners and delivery partners often use the same account for booking tools too. Plus is ready when this account adds renter access."
        >
          <div className="rounded-card bg-slate-50 p-5 text-sm text-muted">
            <p className="font-semibold text-ink">Plus is not lost when you switch workspaces.</p>
            <p className="mt-3">
              Once the renter role is enabled and the membership is active, the header pill in every customer-facing workspace changes from
              <span className="mx-1 inline-flex items-center gap-1 rounded-full bg-[linear-gradient(135deg,#f5a623_0%,#ff6b35_100%)] px-3 py-1 text-xs font-bold text-white">
                <Star className="h-3.5 w-3.5" />
                Plus
              </span>
              to
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[linear-gradient(135deg,#00c897_0%,#0f2a47_100%)] px-3 py-1 text-xs font-bold text-white">
                <BadgeCheck className="h-3.5 w-3.5" />
                Pro Member
              </span>
              automatically.
            </p>
          </div>
        </WorkspacePanel>
      </div>
    </div>
  );
}
