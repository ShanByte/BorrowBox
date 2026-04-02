import { Link } from "react-router-dom";

import { Logo } from "../Logo";

export function PublicFooter() {
  return (
    <footer className="border-t border-white/70 bg-white/90">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_repeat(3,minmax(0,1fr))] lg:px-8">
        <div>
          <Logo />
          <p className="mt-4 max-w-md text-sm leading-7 text-slate-600">
            BorrowBox helps renters, owners, and delivery teams coordinate premium tool rentals
            with clear pricing, verified listings, and a calmer workflow.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-[0.24em] text-slate-500">Explore</h3>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <Link to="/" className="block transition hover:text-primary">
              Home
            </Link>
            <Link to="/tools" className="block transition hover:text-primary">
              Browse Tools
            </Link>
            <a href="/#how-it-works" className="block transition hover:text-primary">
              How It Works
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-[0.24em] text-slate-500">Accounts</h3>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <Link to="/register" className="block transition hover:text-primary">
              Create Account
            </Link>
            <Link to="/login" className="block transition hover:text-primary">
              Log In
            </Link>
            <Link to="/forgot-password" className="block transition hover:text-primary">
              Reset Password
            </Link>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-[0.24em] text-slate-500">Trust</h3>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <Link to="/terms" className="block transition hover:text-primary">
              Terms and Conditions
            </Link>
            <Link to="/privacy" className="block transition hover:text-primary">
              Privacy Policy
            </Link>
            <p>Transparent deposits and delivery fees</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
