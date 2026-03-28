type UserWithRoles = {
  roles: string[];
};

export function getPostLoginPath(user: UserWithRoles | null | undefined): string {
  if (!user) {
    return "/login";
  }

  return user.roles.includes("ADMIN") ? "/dashboard" : "/app";
}
