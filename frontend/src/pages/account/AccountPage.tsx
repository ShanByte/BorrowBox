import { BadgeCheck, KeyRound, ShieldCheck, UserRound } from "lucide-react";

import { RoleSwitcher } from "../../components/member/RoleSwitcher";
import { useAuthStore } from "../../store/authStore";
import { getPreferredWorkspaceRole } from "../../utils/authNavigation";
import { getRoleLabel } from "../../utils/memberUi";

export function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const currentWorkspaceRole = getPreferredWorkspaceRole(user, activeRole);

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Personal Settings
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">My Account</h1>
        <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-400">
          Review your BorrowBox identity, roles, and account access details in one place.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-50 p-3 text-primary dark:bg-blue-500/10 dark:text-blue-300">
              <UserRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Profile
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                Account identity
              </h2>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                Name
              </p>
              <p className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">
                {user?.name ?? "BorrowBox Member"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                Email
              </p>
              <p className="mt-2 text-sm text-gray-700 dark:text-gray-200">
                {user?.email ?? "Not available"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                Roles
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(user?.roles ?? []).map((role) => (
                  <span
                    key={role}
                    className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary dark:bg-blue-500/10 dark:text-blue-300"
                  >
                    {getRoleLabel(role)}
                  </span>
                ))}
              </div>
            </div>

            {currentWorkspaceRole && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Active workspace
                </p>
                <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                  {getRoleLabel(currentWorkspaceRole)}
                </p>
              </div>
            )}

            <RoleSwitcher className="dark:border-gray-800 dark:bg-gray-950 dark:shadow-none" compact />
          </div>
        </section>

        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-50 p-3 text-primary dark:bg-blue-500/10 dark:text-blue-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Access
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                Sign-in and verification
              </h2>
            </div>
          </div>

          <div className="mt-6 grid gap-4">
            <article className="rounded-3xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-950">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-3 text-primary shadow-sm dark:bg-gray-900">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    Password sign-in is active
                  </p>
                  <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
                    BorrowBox currently uses your email and password for account access. Extra
                    authenticator-based sign-in is turned off for this workspace right now.
                  </p>
                </div>
              </div>
            </article>

            <article className="rounded-3xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-950">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-3 text-primary shadow-sm dark:bg-gray-900">
                  <BadgeCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    Verification status
                  </p>
                  <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
                    {user?.isPhoneVerified
                      ? "Your phone has already been verified for this account."
                      : "Phone verification is optional for now, so you can continue using BorrowBox without extra setup while OTP delivery stays turned off."}
                  </p>
                </div>
              </div>
            </article>

            <article className="rounded-3xl border border-blue-100 bg-blue-50 p-5 text-sm leading-6 text-blue-900 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-100">
              If you turn phone verification or advanced sign-in security back on later, the
              verification system can be reactivated without rebuilding your account or role data.
            </article>
          </div>
        </section>
      </div>
    </section>
  );
}
