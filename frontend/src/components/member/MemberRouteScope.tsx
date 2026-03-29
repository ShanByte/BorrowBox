import { useEffect } from "react";

import { useAuthStore } from "../../store/authStore";
import {
  getMemberWorkspaceRole,
  type MemberRole
} from "../../utils/authNavigation";

interface MemberRouteScopeProps {
  children: React.ReactNode;
  role?: MemberRole;
}

export function MemberRouteScope({ children, role }: MemberRouteScopeProps) {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const setActiveRole = useAuthStore((state) => state.setActiveRole);

  useEffect(() => {
    if (!user) {
      return;
    }

    const nextRole =
      role && user.roles.includes(role)
        ? role
        : getMemberWorkspaceRole(user, activeRole);

    if (nextRole && nextRole !== activeRole) {
      setActiveRole(nextRole);
    }
  }, [activeRole, role, setActiveRole, user]);

  return <>{children}</>;
}
