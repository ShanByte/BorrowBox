import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  BadgeCheck,
  Boxes,
  Building2,
  CreditCard,
  KeyRound,
  ShieldCheck,
  Truck,
  UserRound
} from "lucide-react";

import { RoleSwitcher } from "../../components/member/RoleSwitcher";
import {
  getMyAccountProfile,
  getMyOwnerBankDetails,
  updateMyAccountProfile,
  updateMyOwnerBankDetails
} from "../../services/account.service";
import { addRole, changePassword } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";
import {
  getPreferredWorkspaceRole,
  type BorrowBoxRole,
  type MemberRole
} from "../../utils/authNavigation";
import { getApiErrorMessage } from "../../utils/apiError";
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
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const setUser = useAuthStore((state) => state.setUser);
  const currentWorkspaceRole = getPreferredWorkspaceRole(user, activeRole);
  const [isAddingRole, setIsAddingRole] = useState<MemberRole | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [branchName, setBranchName] = useState("");
  const [upiId, setUpiId] = useState("");

  const profileQuery = useQuery({
    queryKey: ["account", "profile"],
    queryFn: getMyAccountProfile
  });

  const hasOwnerRole = (profileQuery.data?.roles ?? user?.roles ?? []).includes("OWNER");
  const hasAdminRole = (profileQuery.data?.roles ?? user?.roles ?? []).includes("ADMIN");
  const ownerBankQuery = useQuery({
    queryKey: ["account", "owner-bank-details"],
    queryFn: getMyOwnerBankDetails,
    enabled: hasOwnerRole
  });

  useEffect(() => {
    if (!profileQuery.data) {
      return;
    }

    setName(profileQuery.data.name);
    setEmail(profileQuery.data.email);
    setPhone(profileQuery.data.phone);
    setAvatarUrl(profileQuery.data.avatarUrl ?? "");
  }, [profileQuery.data]);

  useEffect(() => {
    if (!ownerBankQuery.data?.details) {
      setAccountHolderName("");
      setBankName("");
      setAccountNumber("");
      setConfirmAccountNumber("");
      setIfscCode("");
      setBranchName("");
      setUpiId("");
      return;
    }

    setAccountHolderName(ownerBankQuery.data.details.accountHolderName);
    setBankName(ownerBankQuery.data.details.bankName);
    setAccountNumber(ownerBankQuery.data.details.accountNumber);
    setConfirmAccountNumber(ownerBankQuery.data.details.accountNumber);
    setIfscCode(ownerBankQuery.data.details.ifscCode);
    setBranchName(ownerBankQuery.data.details.branchName ?? "");
    setUpiId(ownerBankQuery.data.details.upiId ?? "");
  }, [ownerBankQuery.data]);

  const missingRoles = useMemo(
    () =>
      memberRoleCards.filter((item) => !((profileQuery.data?.roles ?? user?.roles ?? []).includes(item.role))),
    [profileQuery.data?.roles, user?.roles]
  );

  const canChangePassword =
    currentPassword.length >= 8 &&
    newPassword.length >= 8 &&
    newPassword === confirmPassword &&
    newPassword !== currentPassword;
  const canSaveProfile =
    name.trim().length > 0 &&
    email.trim().length > 0 &&
    phone.trim().length >= 10;
  const canSaveOwnerBank =
    accountHolderName.trim().length > 1 &&
    bankName.trim().length > 1 &&
    /^\d{9,18}$/.test(accountNumber.trim()) &&
    accountNumber.trim() === confirmAccountNumber.trim() &&
    ifscCode.trim().length >= 11;

  const handleAddRole = async (role: MemberRole) => {
    setIsAddingRole(role);
    try {
      const result = await addRole(role);
      setUser(result.user);
      toast.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["account", "profile"] });
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, "Could not add that role right now."));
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
      toast.error(getApiErrorMessage(error, "Could not change the password."));
    } finally {
      setIsSavingPassword(false);
    }
  };

  const profileMutation = useMutation({
    mutationFn: () =>
      updateMyAccountProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        ...(hasAdminRole ? {} : { avatarUrl: avatarUrl.trim() || null })
      }),
    onSuccess: async (result) => {
      setUser({
        ...(user ?? {
          id: result.id,
          roles: result.roles as BorrowBoxRole[]
        }),
        name: result.name,
        email: result.email,
        roles: result.roles as BorrowBoxRole[],
        isEmailVerified: result.isEmailVerified,
        isPhoneVerified: result.isPhoneVerified
      });
      toast.success("Profile updated");
      await queryClient.invalidateQueries({ queryKey: ["account", "profile"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Could not update your profile right now."));
    }
  });

  const ownerBankMutation = useMutation({
    mutationFn: () =>
      updateMyOwnerBankDetails({
        accountHolderName: accountHolderName.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        ifscCode: ifscCode.trim().toUpperCase(),
        branchName: branchName.trim() || undefined,
        upiId: upiId.trim() || undefined
      }),
    onSuccess: async () => {
      toast.success("Owner payout details saved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["account", "owner-bank-details"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "owner-payouts"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "users"] })
      ]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Could not save payout details."));
    }
  });

  if (profileQuery.isPending) {
    return (
      <section className="py-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="h-[520px] animate-pulse rounded-3xl bg-slate-200/80" />
          <div className="h-[520px] animate-pulse rounded-3xl bg-slate-200/80" />
        </div>
      </section>
    );
  }

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Personal Settings
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">My Account</h1>
        <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-400">
          Update your platform profile, manage workspaces, and keep owner payout details ready for
          admin settlements.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <section className="space-y-6 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-50 p-3 text-primary dark:bg-blue-500/10 dark:text-blue-300">
              <UserRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Profile</p>
              <h2 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                Edit account details
              </h2>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Full name
              </span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Phone
              </span>
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
            {!hasAdminRole ? (
              <label className="block">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Avatar URL
                </span>
                <input
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>
            ) : null}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                Email verification
              </p>
              <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                {profileQuery.data?.isEmailVerified ? "Verified" : "Pending"}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                Phone verification
              </p>
              <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                {profileQuery.data?.isPhoneVerified ? "Verified" : "Pending"}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                Active workspace
              </p>
              <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                {currentWorkspaceRole ? getRoleLabel(currentWorkspaceRole) : "Member"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
              Roles
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(profileQuery.data?.roles ?? []).map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary dark:bg-blue-500/10 dark:text-blue-300"
                >
                  {getRoleLabel(role as BorrowBoxRole)}
                </span>
              ))}
            </div>
            <div className="mt-4">
              <RoleSwitcher className="dark:border-gray-800 dark:bg-gray-950 dark:shadow-none" compact />
            </div>
          </div>

          <button
            type="button"
            disabled={profileMutation.isPending || !canSaveProfile}
            onClick={() => profileMutation.mutate()}
            className="inline-flex rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {profileMutation.isPending ? "Saving..." : "Save profile changes"}
          </button>

          {hasOwnerRole ? (
            <article
              id="owner-bank-details"
              className="rounded-3xl border border-emerald-100 bg-emerald-50/70 p-5 dark:border-emerald-500/20 dark:bg-emerald-500/10"
            >
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-3 text-emerald-700 shadow-sm dark:bg-gray-900 dark:text-emerald-300">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700 dark:text-emerald-300">
                    Owner Payouts
                  </p>
                  <h3 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                    Bank details for owner settlements
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-gray-700 dark:text-gray-300">
                    These details are visible only to BorrowBox admins so completed-order earnings
                    can be transferred to the right owner account.
                  </p>
                </div>
              </div>

              {ownerBankQuery.data?.ready ? (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/20 dark:bg-gray-950 dark:text-emerald-200">
                  Current payout profile: {ownerBankQuery.data.details?.bankName} ·{" "}
                  {ownerBankQuery.data.details?.accountNumberMasked} · updated{" "}
                  {new Date(ownerBankQuery.data.details?.updatedAt ?? "").toLocaleDateString()}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  Add your payout details now so admins can settle your owner share without follow-up.
                </div>
              )}

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Account holder name
                  </span>
                  <input
                    value={accountHolderName}
                    onChange={(event) => setAccountHolderName(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Bank name
                  </span>
                  <input
                    value={bankName}
                    onChange={(event) => setBankName(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Account number
                  </span>
                  <input
                    value={accountNumber}
                    onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, ""))}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Confirm account number
                  </span>
                  <input
                    value={confirmAccountNumber}
                    onChange={(event) =>
                      setConfirmAccountNumber(event.target.value.replace(/\D/g, ""))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    IFSC code
                  </span>
                  <input
                    value={ifscCode}
                    onChange={(event) => setIfscCode(event.target.value.toUpperCase())}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm uppercase outline-none transition focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Branch name
                  </span>
                  <input
                    value={branchName}
                    onChange={(event) => setBranchName(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    UPI ID (optional)
                  </span>
                  <input
                    value={upiId}
                    onChange={(event) => setUpiId(event.target.value)}
                    placeholder="name@bank"
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
              </div>

              {confirmAccountNumber.trim().length > 0 &&
              accountNumber.trim() !== confirmAccountNumber.trim() ? (
                <p className="mt-3 text-sm text-red-600">
                  Account number and confirmation must match.
                </p>
              ) : null}

              <button
                type="button"
                disabled={ownerBankMutation.isPending || !canSaveOwnerBank}
                onClick={() => ownerBankMutation.mutate()}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CreditCard className="h-4 w-4" />
                {ownerBankMutation.isPending ? "Saving..." : "Save payout details"}
              </button>
            </article>
          ) : null}
        </section>

        <section className="space-y-6 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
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

          <article className="rounded-3xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-950">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-white p-3 text-primary shadow-sm dark:bg-gray-900">
                <BadgeCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">Add another role</p>
                <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
                  Activate missing renter, owner, or delivery access from here without creating a
                  second account.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {memberRoleCards.map((item) => {
                const Icon = item.icon;
                const alreadyEnabled = (profileQuery.data?.roles ?? user?.roles ?? []).includes(item.role);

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

            {missingRoles.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                All self-service roles are already active on this account.
              </div>
            ) : null}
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

            {confirmPassword.length > 0 && newPassword !== confirmPassword ? (
              <p className="mt-3 text-sm text-red-600">
                The new password and confirmation must match.
              </p>
            ) : null}

            {newPassword.length > 0 && newPassword === currentPassword ? (
              <p className="mt-3 text-sm text-red-600">
                The new password must be different from the current password.
              </p>
            ) : null}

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
        </section>
      </div>
    </section>
  );
}
