import { ShieldCheck, ShieldAlert, LogOut, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { logout } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";

function roleCopy(roles: string[]): string {
  if (roles.includes("OWNER") && roles.includes("RENTER")) {
    return "You can list your own tools and also rent tools from other BorrowBox members.";
  }

  if (roles.includes("OWNER")) {
    return "Your owner account is active. You can use this portal to confirm that registration and verification are working.";
  }

  return "Your renter account is active. You can use this portal to confirm that registration and verification are working.";
}

export function UserPortalPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const clearUser = useAuthStore((state) => state.clearUser);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Local auth state still needs to be cleared for a clean user logout.
    }

    clearUser();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-[32px] border border-gray-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Member Portal
              </p>
              <h1 className="mt-3 text-3xl font-bold text-gray-900">
                Welcome to BorrowBox, {user?.name ?? "Member"}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600">
                {roleCopy(user?.roles ?? ["RENTER"])}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-red-300 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <section className="rounded-3xl border border-gray-200 bg-gray-50 p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-primary/10 p-3 text-primary">
                  <UserRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Account summary</h2>
                  <p className="text-sm text-gray-500">
                    This area confirms your registration and sign-in are working.
                  </p>
                </div>
              </div>

              <dl className="mt-6 space-y-4 text-sm">
                <div>
                  <dt className="font-medium text-gray-500">Email</dt>
                  <dd className="mt-1 text-gray-900">{user?.email ?? "Not available"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-gray-500">Roles</dt>
                  <dd className="mt-2 flex flex-wrap gap-2">
                    {(user?.roles ?? []).map((role) => (
                      <span
                        key={role}
                        className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100"
                      >
                        {role}
                      </span>
                    ))}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-3xl border border-gray-200 bg-gray-50 p-6">
              <div className="flex items-center gap-3">
                <div
                  className={`rounded-2xl p-3 ${
                    user?.isPhoneVerified
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {user?.isPhoneVerified ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <ShieldAlert className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Verification status</h2>
                  <p className="text-sm text-gray-500">
                    Registration OTP verification is required before access is granted.
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-2xl bg-white p-4">
                <p className="text-sm font-medium text-gray-900">
                  {user?.isPhoneVerified
                    ? "Your account is verified and ready to use."
                    : "Your account still needs OTP verification."}
                </p>
                <p className="mt-2 text-sm text-gray-600">
                  Verified accounts can sign in successfully and access their BorrowBox member area.
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
