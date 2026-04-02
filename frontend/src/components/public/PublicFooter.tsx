import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Logo } from "../Logo";
import { Button } from "../ui/Button";

export function PublicFooter() {
  const navigate = useNavigate();

  return (
    <footer className="relative overflow-hidden bg-primary text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,200,151,0.18),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(245,166,35,0.18),transparent_22%)]" />

      <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-10 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#0f2a47_0%,#1a3a5c_100%)] p-8 shadow-[0_28px_90px_-42px_rgba(0,0,0,0.5)]">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="section-kicker !text-[#7ff0d4]">Ready To Start</p>
              <h2 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">
                Rent smarter, list faster, and make every tool feel easier to trust.
              </h2>
              <p className="mt-4 max-w-xl text-sm text-white/72 sm:text-base">
                BorrowBox keeps search, pricing, verification, delivery, and return updates in
                one place for renters, owners, and field teams.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                className="bg-accent text-white hover:bg-accent-700"
                onClick={() => navigate("/register")}
                trailingIcon={<ArrowRight className="h-4 w-4" />}
              >
                Create Account
              </Button>
              <Button
                variant="outline"
                className="border-white/25 bg-white/10 text-white hover:border-white/30 hover:bg-white/16 hover:text-white"
                onClick={() => navigate("/tools")}
              >
                Browse Tools
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-10 lg:grid-cols-[1.2fr_repeat(3,minmax(0,1fr))] xl:grid-cols-[1.2fr_repeat(4,minmax(0,1fr))]">
          <div className="max-w-sm">
            <Logo light />
            <p className="mt-5 text-sm leading-8 text-white/70">
              BorrowBox helps renters, owners, and delivery teams coordinate hyperlocal tool
              rentals with clearer pricing, verified listings, and calmer operations.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.26em] text-[#7ff0d4]">Explore</h3>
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
            <h3 className="text-sm font-bold uppercase tracking-[0.26em] text-[#7ff0d4]">Accounts</h3>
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
            <h3 className="text-sm font-bold uppercase tracking-[0.26em] text-[#7ff0d4]">Marketplace</h3>
            <div className="mt-5 space-y-3 text-sm text-white/72">
              <p>Verified owners and renters</p>
              <p>Transparent deposit and delivery pricing</p>
              <p>Designed for local discovery and coordination</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.26em] text-[#7ff0d4]">Trust</h3>
            <div className="mt-5 space-y-3 text-sm text-white/72">
              <Link to="/terms" className="block transition hover:text-white">
                Terms and Conditions
              </Link>
              <Link to="/privacy" className="block transition hover:text-white">
                Privacy Policy
              </Link>
              <p>Verification, booking transparency, and safer rental workflows.</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
