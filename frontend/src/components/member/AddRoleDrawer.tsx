import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, Boxes, PlusCircle, Truck, X } from "lucide-react";

import { addRole } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";
import { type MemberRole } from "../../utils/authNavigation";
import { getRoleLabel } from "../../utils/memberUi";

const roleCards: Array<{
  role: MemberRole;
  title: string;
  description: string;
  icon: typeof Boxes;
}> = [
  {
    role: "RENTER",
    title: "Rent Tools",
    description: "Browse listings, book equipment, manage orders, and leave renter reviews.",
    icon: Boxes
  },
  {
    role: "OWNER",
    title: "List My Tools",
    description: "Create listings, review requests, and track earnings from your owner workspace.",
    icon: BadgeCheck
  },
  {
    role: "DELIVERY_AGENT",
    title: "Work as Delivery Agent",
    description: "Accept nearby handoffs, complete jobs, and monitor delivery payouts.",
    icon: Truck
  }
];

interface AddRoleDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddRoleDrawer({ isOpen, onClose }: AddRoleDrawerProps) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [isAddingRole, setIsAddingRole] = useState<MemberRole | null>(null);

  const missingRoles = useMemo(
    () => roleCards.filter((item) => !(user?.roles ?? []).includes(item.role)),
    [user?.roles]
  );

  const handleAddRole = async (role: MemberRole) => {
    setIsAddingRole(role);
    try {
      const result = await addRole(role);
      setUser(result.user);
      toast.success(result.message || `${getRoleLabel(role)} access added successfully.`);
      onClose();
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not add that role right now.");
    } finally {
      setIsAddingRole(null);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[rgba(13,27,42,0.42)] backdrop-blur-[2px]">
      <button
        type="button"
        aria-label="Close add role drawer"
        className="flex-1"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-role-title"
        className="relative h-full w-full max-w-[460px] overflow-y-auto border-l border-[rgba(15,42,71,0.08)] bg-white px-5 py-6 shadow-[0_24px_80px_rgba(13,27,42,0.24)] sm:px-6"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full border border-[rgba(15,42,71,0.08)] p-2 text-muted transition hover:border-primary hover:text-primary"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="rounded-[28px] bg-[linear-gradient(145deg,#0f2a47_0%,#17395c_58%,#0f2a47_100%)] px-5 py-6 text-white">
          <div className="inline-flex rounded-[18px] bg-white/10 p-3 text-[#7ff0d4]">
            <PlusCircle className="h-5 w-5" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-[#7ff0d4]">
            Add A New Role
          </p>
          <h2 id="add-role-title" className="mt-3 text-3xl font-extrabold leading-tight">
            Expand this account without creating another login.
          </h2>
          <p className="mt-4 text-sm leading-6 text-white/72">
            BorrowBox lets one account carry renter, owner, and delivery access. Admin access
            stays separate and never appears here.
          </p>
        </div>

        <div className="mt-6 space-y-4">
          {missingRoles.map((item) => {
            const Icon = item.icon;

            return (
              <article
                key={item.role}
                className="product-card border border-[rgba(15,42,71,0.08)] p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="inline-flex rounded-[18px] bg-[rgba(0,200,151,0.10)] p-3 text-accent">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-[rgba(15,42,71,0.04)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    {getRoleLabel(item.role)}
                  </span>
                </div>

                <h3 className="mt-5 text-xl font-extrabold text-ink">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted">{item.description}</p>

                <button
                  type="button"
                  onClick={() => void handleAddRole(item.role)}
                  disabled={isAddingRole === item.role}
                  className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isAddingRole === item.role ? "Adding role..." : `Add ${item.title}`}
                </button>
              </article>
            );
          })}

          {missingRoles.length === 0 ? (
            <div className="rounded-[24px] border border-[rgba(56,161,105,0.18)] bg-[rgba(56,161,105,0.08)] p-5 text-sm leading-6 text-success">
              All self-service roles are already active on this account. Your switch workspace menu
              is already up to date.
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
