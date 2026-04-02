import { Link, useNavigate } from "react-router-dom";

import { Logo } from "../Logo";
import { Button } from "../ui/Button";

export function PublicFooter() {
  const navigate = useNavigate();

  return (
    <footer className="relative overflow-hidden bg-[#101827] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.2),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(249,115,22,0.16),_transparent_24%)]" />

      <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-8">
        <div className="rounded-[32px] border border-white/10 bg-white/5 p-6 shadow-[0_30px_90px_-50px_rgba(15,23,42,0.75)] backdrop-blur-sm lg:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[#9fb4d9]">
                Built For Real Workdays
              </p>
              <h2 className="mt-3 text-3xl font-black leading-tight text-white sm:text-4xl">
                Turn idle equipment into bookings, or source the exact tool your next project needs.
              </h2>
              <p className="mt-4 text-sm leading-7 text-white/72 sm:text-base">
                BorrowBox keeps pricing, verification, delivery, and return coordination in one calm
                place for renters, owners, and field teams.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                className="bg-white text-slate-950 hover:bg-[#f4ede4]"
                onClick={() => navigate("/tools")}
              >
                Browse Tools
              </Button>
              <Button
                variant="outline"
                className="border-white/15 bg-white/8 text-white hover:border-white/25 hover:bg-white/12 hover:text-white"
                onClick={() => navigate("/register")}
              >
                Create Account
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.15fr_repeat(3,minmax(0,1fr))]">
          <div>
            <Logo light />
            <p className="mt-5 max-w-md text-sm leading-8 text-white/68">
              BorrowBox helps renters, owners, and delivery teams coordinate premium tool rentals
              with clearer pricing, verified listings, and a workflow that feels organized from first
              search to final return.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.26em] text-[#97accf]">Explore</h3>
            <div className="mt-5 space-y-3 text-sm text-white/72">
              <Link to="/" className="block transition hover:text-white">
                Home
              </Link>
              <Link to="/tools" className="block transition hover:text-white">
                Browse Tools
              </Link>
              <a href="/#how-it-works" className="block transition hover:text-white">
                How It Works
              </a>
              <a href="/#why-borrowbox" className="block transition hover:text-white">
                Why BorrowBox
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.26em] text-[#97accf]">Accounts</h3>
            <div className="mt-5 space-y-3 text-sm text-white/72">
              <Link to="/register" className="block transition hover:text-white">
                Create Account
              </Link>
              <Link to="/login" className="block transition hover:text-white">
                Log In
              </Link>
              <Link to="/forgot-password" className="block transition hover:text-white">
                Reset Password
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.26em] text-[#97accf]">Trust</h3>
            <div className="mt-5 space-y-3 text-sm text-white/72">
              <Link to="/terms" className="block transition hover:text-white">
                Terms and Conditions
              </Link>
              <Link to="/privacy" className="block transition hover:text-white">
                Privacy Policy
              </Link>
              <p>Transparent deposits, delivery fees, and verified listings.</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
