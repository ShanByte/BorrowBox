export type BorrowBoxRole = "ADMIN" | "OWNER" | "RENTER" | "DELIVERY_AGENT";
export type MemberRole = Exclude<BorrowBoxRole, "ADMIN">;
export const CHOOSE_WORKSPACE_PATH = "/choose-workspace";

export const WORKSPACE_ROLE_ORDER: BorrowBoxRole[] = [
  "RENTER",
  "OWNER",
  "DELIVERY_AGENT",
  "ADMIN"
];

export const MEMBER_ROLE_ORDER: MemberRole[] = ["RENTER", "OWNER", "DELIVERY_AGENT"];
export const MEMBER_ROLES = [...MEMBER_ROLE_ORDER];

export type UserWithRoles = {
  roles: string[];
};

export function isBorrowBoxRole(role: string): role is BorrowBoxRole {
  return WORKSPACE_ROLE_ORDER.includes(role as BorrowBoxRole);
}

export function isMemberRole(role: string): role is MemberRole {
  return MEMBER_ROLE_ORDER.includes(role as MemberRole);
}

function getNormalizedRoles(user: UserWithRoles | null | undefined): BorrowBoxRole[] {
  if (!user) {
    return [];
  }

  const roles = new Set(user.roles.filter(isBorrowBoxRole));
  return WORKSPACE_ROLE_ORDER.filter((role) => roles.has(role));
}

export function getAvailableWorkspaceRoles(
  user: UserWithRoles | null | undefined
): BorrowBoxRole[] {
  return getNormalizedRoles(user);
}

export function getMemberRoles(user: UserWithRoles | null | undefined): MemberRole[] {
  return getNormalizedRoles(user).filter(isMemberRole);
}

export function getMemberWorkspaceRole(
  user: UserWithRoles | null | undefined,
  preferredRole?: BorrowBoxRole | null
): MemberRole | null {
  const memberRoles = getMemberRoles(user);

  if (memberRoles.length === 0) {
    return null;
  }

  if (preferredRole && isMemberRole(preferredRole) && memberRoles.includes(preferredRole)) {
    return preferredRole;
  }

  return MEMBER_ROLE_ORDER.find((role) => memberRoles.includes(role)) ?? memberRoles[0];
}

export function getPreferredWorkspaceRole(
  user: UserWithRoles | null | undefined,
  preferredRole?: BorrowBoxRole | null
): BorrowBoxRole | null {
  const roles = getAvailableWorkspaceRoles(user);

  if (preferredRole && roles.includes(preferredRole)) {
    return preferredRole;
  }

  const memberRole = getMemberWorkspaceRole(user);
  if (memberRole) {
    return memberRole;
  }

  return roles.includes("ADMIN") ? "ADMIN" : null;
}

export function getRoleHomePath(role: BorrowBoxRole): string {
  switch (role) {
    case "ADMIN":
      return "/dashboard";
    case "OWNER":
      return "/owner/dashboard";
    case "DELIVERY_AGENT":
      return "/delivery/dashboard";
    case "RENTER":
    default:
      return "/home";
  }
}

export function getPostLoginPath(user: UserWithRoles | null | undefined): string {
  if (!user) {
    return "/login";
  }

  const roles = getAvailableWorkspaceRoles(user);

  if (roles.length === 0) {
    return "/login";
  }

  if (roles.length === 1) {
    return getRoleHomePath(roles[0]);
  }

  return CHOOSE_WORKSPACE_PATH;
}

export function getPostAuthWorkspacePath(
  user: UserWithRoles | null | undefined,
  preferredRole?: BorrowBoxRole | null
): string {
  if (!user) {
    return "/login";
  }

  const roles = getAvailableWorkspaceRoles(user);

  if (roles.length === 0) {
    return "/login";
  }

  if (roles.length === 1) {
    return getRoleHomePath(roles[0]);
  }

  if (preferredRole && roles.includes(preferredRole)) {
    return getRoleHomePath(preferredRole);
  }

  return CHOOSE_WORKSPACE_PATH;
}

export function getWorkspaceHomePath(
  user: UserWithRoles | null | undefined,
  preferredRole?: BorrowBoxRole | null
): string {
  const workspaceRole = getPreferredWorkspaceRole(user, preferredRole);
  return workspaceRole ? getRoleHomePath(workspaceRole) : getPostLoginPath(user);
}

export function getMemberWorkspaceHomePath(
  user: UserWithRoles | null | undefined,
  preferredRole?: BorrowBoxRole | null
): string | null {
  const workspaceRole = getMemberWorkspaceRole(user, preferredRole);
  return workspaceRole ? getRoleHomePath(workspaceRole) : null;
}
