import { ArrowLeftRight } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

import { useAuthStore } from "../../store/authStore";
import {
  getAvailableWorkspaceRoles,
  getRoleHomePath,
  type BorrowBoxRole
} from "../../utils/authNavigation";
import { cn } from "../../utils/adminUi";
import { getRoleLabel } from "../../utils/memberUi";

interface RoleSwitcherProps {
  className?: string;
  compact?: boolean;
}

export function RoleSwitcher({ className, compact = false }: RoleSwitcherProps) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const setActiveRole = useAuthStore((state) => state.setActiveRole);

  const roles = useMemo(() => getAvailableWorkspaceRoles(user), [user]);

  if (roles.length <= 1) {
    return null;
  }

  const handleSelectRole = (role: BorrowBoxRole) => {
    setActiveRole(role);
    navigate(getRoleHomePath(role), { replace: true });
  };

  return (
    <section
      className={cn(
        "rounded-3xl border border-slate-200 bg-white p-4 shadow-sm",
        compact ? "p-4" : "p-5",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="rounded-2xl bg-primary/10 p-2.5 text-primary">
          <ArrowLeftRight className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">Switch workspace</p>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            One account can move between admin, owner, renter, and delivery experiences.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {roles.map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => handleSelectRole(role)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold transition",
              activeRole === role
                ? "bg-primary text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary"
            )}
          >
            {getRoleLabel(role)}
          </button>
        ))}
      </div>
    </section>
  );
}
