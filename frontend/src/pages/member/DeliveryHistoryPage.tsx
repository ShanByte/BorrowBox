import { useQuery } from "@tanstack/react-query";
import { Clock3, Truck, Wallet } from "lucide-react";

import { WorkspaceEmptyState, WorkspacePanel } from "../../components/member/WorkspacePrimitives";
import { getDeliveryHistory } from "../../services/member.service";
import { formatCurrency } from "../../utils/memberUi";

export function DeliveryHistoryPage() {
  const historyQuery = useQuery({
    queryKey: ["member", "delivery", "history"],
    queryFn: () => getDeliveryHistory(20)
  });

  if (historyQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-[28px] bg-slate-100" />
        <div className="h-96 animate-pulse rounded-[28px] bg-slate-100" />
      </div>
    );
  }

  const history = historyQuery.data;

  if (!history) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Delivery history could not be loaded.
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Delivery history</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Completed delivery work</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Review completed jobs, recent payout amounts, and the route history attached to your delivery account.
        </p>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Completed jobs</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">0</p>
            </div>
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <Truck className="h-5 w-5" />
            </div>
          </div>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Total earnings</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatCurrency(0)}
              </p>
            </div>
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Average payout</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatCurrency(0)}
              </p>
            </div>
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <Clock3 className="h-5 w-5" />
            </div>
          </div>
        </article>
      </div>

      <WorkspacePanel
        kicker="History"
        title="Recent history"
        description="Completed jobs will appear here after live delivery work starts."
      >
        <WorkspaceEmptyState
          title="No deliveries yet"
          description="Completed work, route history, and payout-ready jobs will appear here once delivery activity starts."
        />
      </WorkspacePanel>
    </div>
  );
}
