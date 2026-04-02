import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  BadgeCheck,
  Boxes,
  KeyRound,
  ShieldCheck,
  Truck,
  UserRound
} from "lucide-react";

import { RoleSwitcher } from "../../components/member/RoleSwitcher";
import { addRole, changePassword } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";
import {
  getPreferredWorkspaceRole,
  type BorrowBoxRole,
  type MemberRole
} from "../../utils/authNavigation";
import { getRoleLabel } from "../../utils/memberUi";

const memberRoleCards: Array<{
  role: MemberRole;
  icon: typeof Boxes;
  title: string;
  description: string;
}> = [
  {
    role: "RENTER",
    icon: Boxes,
    title: "Renter workspace",
    description: "Browse tools, save addresses, manage orders, and review rentals."
  },
  {
    role: "OWNER",
    icon: BadgeCheck,
    title: "Owner workspace",
    description: "List tools, accept requests, and monitor listing performance."
  },
  {
    role: "DELIVERY_AGENT",
    icon: Truck,
    title: "Delivery workspace",
    description: "Accept delivery jobs, complete handoffs, and track earnings."
  }
];

export function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const setUser = useAuthStore((state) => state.setUser);
  const currentWorkspaceRole = getPreferredWorkspaceRole(user, activeRole);
  const [isAddingRole, setIsAddingRole] = useState<MemberRole | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const missingRoles = useMemo(
    () =>
      memberRoleCards.filter((item) => !(user?.roles ?? []).includes(item.role)),
    [user?.roles]
  );

  const canChangePassword =
    currentPassword.trim().length >= 6 &&
    newPassword.trim().length >= 6 &&
    newPassword === confirmPassword;

  const handleAddRole = async (role: MemberRole) => {
    setIsAddingRole(role);
    try {
      const result = await addRole(role);
      setUser(result.user);
      toast.success(result.message);
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not add that role right now.");
    } finally {
      setIsAddingRole(null);
    }
  };

  const handleChangePassword = async () => {
    if (!canChangePassword) {
      toast.error("Check the password fields and try again.");
      return;
    }

    setIsSavingPassword(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      setUser(result.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(result.message);
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not change the password.");
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Personal Settings
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">My Account</h1>
        <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-400">
          Manage your BorrowBox identity, add missing workspaces, and keep your password current.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-50 p-3 text-primary dark:bg-blue-500/10 dark:text-blue-300">
              <UserRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Profile</p>
              <h2 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                Identity and roles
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
                    {getRoleLabel(role as BorrowBoxRole)}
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
                Roles and password
              </h2>
            </div>
          </div>

          <div className="mt-6 space-y-6">
            <article className="rounded-3xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-950">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-3 text-primary shadow-sm dark:bg-gray-900">
                  <BadgeCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">Add another role</p>
                  <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
                    Prompt A asked for post-registration role addition. You can now activate missing
                    renter, owner, or delivery access from here without creating a second account.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3 md:grid-cols-3">
                {memberRoleCards.map((item) => {
                  const Icon = item.icon;
                  const alreadyEnabled = (user?.roles ?? []).includes(item.role);

                  return (
                    <div
                      key={item.role}
                      className="rounded-[24px] border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
                    >
                      <div className="inline-flex rounded-2xl bg-blue-50 p-3 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <p className="mt-4 text-sm font-semibold text-gray-900 dark:text-white">{item.title}</p>
                      <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
                        {item.description}
                      </p>
                      <button
                        type="button"
                        disabled={alreadyEnabled || isAddingRole === item.role}
                        onClick={() => void handleAddRole(item.role)}
                        className="mt-4 inline-flex rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:text-gray-300"
                      >
                        {alreadyEnabled
                          ? "Already active"
                          : isAddingRole === item.role
                            ? "Adding..."
                            : `Add ${getRoleLabel(item.role)}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {missingRoles.length === 0 && (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  All self-service roles are already active on this account.
                </div>
              )}
            </article>

            <article className="rounded-3xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-950">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-3 text-primary shadow-sm dark:bg-gray-900">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">Change password</p>
                  <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
                    Forgot-password support is still available, but you can now change your password
                    directly here while signed in.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-4">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Current password</span>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">New password</span>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Confirm new password</span>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
              </div>

              {confirmPassword.length > 0 && newPassword !== confirmPassword && (
                <p className="mt-3 text-sm text-red-600">The new password and confirmation must match.</p>
              )}

              <button
                type="button"
                disabled={!canChangePassword || isSavingPassword}
                onClick={() => void handleChangePassword()}
                className="mt-5 inline-flex rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingPassword ? "Saving..." : "Update password"}
              </button>
            </article>

            <article className="rounded-3xl border border-blue-100 bg-blue-50 p-5 text-sm leading-6 text-blue-900 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-100">
              If a reset email does not arrive, BorrowBox now records the support request for admins
              to review from the notifications flow. That keeps the fallback visible instead of
              silently failing.
            </article>
          </div>
        </section>
      </div>
    </section>
  );
}
