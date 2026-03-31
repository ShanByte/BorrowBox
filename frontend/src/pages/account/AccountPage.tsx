import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Loader2, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";

import { RoleSwitcher } from "../../components/member/RoleSwitcher";
import {
  disableTotp,
  getTotpStatus,
  setupTotp,
  verifyTotpSetup
} from "../../services/account.service";
import { useAuthStore } from "../../store/authStore";
import { getPreferredWorkspaceRole } from "../../utils/authNavigation";
import { getRoleLabel } from "../../utils/memberUi";

export function AccountPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const currentWorkspaceRole = getPreferredWorkspaceRole(user, activeRole);
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [setupUrl, setSetupUrl] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [disableCode, setDisableCode] = useState("");

  const totpStatusQuery = useQuery({
    queryKey: ["account", "totp-status"],
    queryFn: getTotpStatus
  });

  const setupTotpMutation = useMutation({
    mutationFn: setupTotp,
    onSuccess: (data) => {
      setSetupSecret(data.secret);
      setSetupUrl(data.otpauthUrl);
      setVerifyCode("");
      toast.success("Authenticator setup secret generated");
      void queryClient.invalidateQueries({ queryKey: ["account", "totp-status"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not start 2FA setup");
    }
  });

  const verifyTotpMutation = useMutation({
    mutationFn: (code: string) => verifyTotpSetup(code),
    onSuccess: () => {
      setSetupSecret(null);
      setSetupUrl(null);
      setVerifyCode("");
      toast.success("Two-factor authentication enabled");
      void queryClient.invalidateQueries({ queryKey: ["account", "totp-status"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not verify 2FA code");
    }
  });

  const disableTotpMutation = useMutation({
    mutationFn: (code: string) => disableTotp(code),
    onSuccess: () => {
      setDisableCode("");
      toast.success("Two-factor authentication disabled");
      void queryClient.invalidateQueries({ queryKey: ["account", "totp-status"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not disable 2FA");
    }
  });

  const copySetupValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Clipboard access failed");
    }
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Personal Settings
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">My Account</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Manage your profile details and strengthen account access with two-factor authentication.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            Profile
          </p>
          <div className="mt-5 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                Name
              </p>
              <p className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">
                {user?.name ?? "BorrowBox Admin"}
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
                Phone verification
              </p>
              <span
                className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                  user?.isPhoneVerified
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                }`}
              >
                {user?.isPhoneVerified ? "Verified" : "Pending"}
              </span>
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
                    {role}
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

            {!user?.isPhoneVerified && (
              <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-500/20 dark:bg-amber-500/10">
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Phone verification can be completed later
                </p>
                <p className="mt-2 text-sm leading-7 text-amber-800 dark:text-amber-100/80">
                  Your account is active. When OTP delivery is available, you can verify your phone
                  from the verification screen linked below.
                </p>
                <Link
                  to="/verify-account"
                  className="mt-4 inline-flex rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-amber-900 shadow-sm transition hover:bg-amber-100 dark:bg-slate-950 dark:text-amber-200 dark:hover:bg-slate-900"
                >
                  Open verification screen
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Security
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
                Two-factor authentication
              </h2>
            </div>
            <div className="rounded-full bg-blue-50 p-3 text-primary dark:bg-blue-500/10 dark:text-blue-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>

          {totpStatusQuery.isPending ? (
            <div className="mt-6 h-40 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
          ) : (
            <>
              <div className="mt-6 rounded-3xl border border-gray-200 p-5 dark:border-gray-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      Current status
                    </p>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      {totpStatusQuery.data?.enabled
                        ? "2FA is active on this account."
                        : totpStatusQuery.data?.pendingSetup
                          ? "Setup is pending. Verify the authenticator code to finish enabling 2FA."
                          : "2FA is not enabled yet."}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      totpStatusQuery.data?.enabled
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                    }`}
                  >
                    {totpStatusQuery.data?.enabled ? "Enabled" : "Disabled"}
                  </span>
                </div>
              </div>

              {!totpStatusQuery.data?.enabled && (
                <div className="mt-6 space-y-4 rounded-3xl border border-gray-200 p-5 dark:border-gray-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        Step 1
                      </p>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        Generate a setup secret and add it to your authenticator app.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setupTotpMutation.mutate()}
                      disabled={setupTotpMutation.isPending}
                      className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {setupTotpMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                      Generate Secret
                    </button>
                  </div>

                  {setupSecret ? (
                    <>
                      <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-950">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                              Secret
                            </p>
                            <p className="mt-2 break-all font-mono text-sm text-gray-900 dark:text-white">
                              {setupSecret}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void copySetupValue(setupSecret)}
                            className="rounded-full p-2 text-gray-500 transition hover:bg-white hover:text-primary dark:hover:bg-gray-800"
                            aria-label="Copy 2FA secret"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {setupUrl && (
                        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-950">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                                OTPAuth URL
                              </p>
                              <p className="mt-2 break-all font-mono text-xs text-gray-900 dark:text-white">
                                {setupUrl}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void copySetupValue(setupUrl)}
                              className="rounded-full p-2 text-gray-500 transition hover:bg-white hover:text-primary dark:hover:bg-gray-800"
                              aria-label="Copy OTPAuth URL"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                          Step 2
                        </label>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                          Enter the 6-digit code from your authenticator app to finish setup.
                        </p>
                        <input
                          value={verifyCode}
                          onChange={(event) => setVerifyCode(event.target.value)}
                          inputMode="numeric"
                          placeholder="123456"
                          className="mt-3 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => verifyTotpMutation.mutate(verifyCode.trim())}
                          disabled={verifyCode.trim().length !== 6 || verifyTotpMutation.isPending}
                          className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {verifyTotpMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                          Verify and Enable
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Generate a secret to begin setup. If a previous setup expired, this will create a fresh one.
                    </p>
                  )}
                </div>
              )}

              {totpStatusQuery.data?.enabled && (
                <div className="mt-6 rounded-3xl border border-red-200 p-5 dark:border-red-500/20">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    Disable two-factor authentication
                  </p>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Enter a current 6-digit code to remove 2FA from this account.
                  </p>
                  <input
                    value={disableCode}
                    onChange={(event) => setDisableCode(event.target.value)}
                    inputMode="numeric"
                    placeholder="123456"
                    className="mt-4 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => disableTotpMutation.mutate(disableCode.trim())}
                    disabled={disableCode.trim().length !== 6 || disableTotpMutation.isPending}
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {disableTotpMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Disable 2FA
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </section>
  );
}
