import { Outlet, useLocation } from "react-router-dom";

import { PublicFooter } from "./PublicFooter";
import { PublicNavbar } from "./PublicNavbar";
import { cn } from "../../utils/adminUi";

export function PublicLayout() {
  const location = useLocation();
  const isBrowsePage = location.pathname.startsWith("/tools");

  return (
    <div className="min-h-screen bg-site text-slate-950">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <PublicNavbar />
      <main
        id="main-content"
        className={cn(
          "min-h-[calc(100vh-88px)]",
          isBrowsePage ? "bg-[radial-gradient(circle_at_top_right,_rgba(59,130,246,0.12),_transparent_32%),linear-gradient(180deg,#f8fafc_0%,#eef6ff_100%)]" : ""
        )}
      >
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
}
