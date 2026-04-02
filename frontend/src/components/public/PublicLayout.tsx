import { Outlet, useLocation } from "react-router-dom";

import { PublicFooter } from "./PublicFooter";
import { PublicNavbar } from "./PublicNavbar";
import { cn } from "../../utils/adminUi";

export function PublicLayout() {
  const location = useLocation();
  const isBrowsePage = location.pathname.startsWith("/tools");
  const isLandingPage = location.pathname === "/";
  const isLegalPage =
    location.pathname === "/terms" || location.pathname === "/privacy";

  return (
    <div className="min-h-screen bg-surface text-ink">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <PublicNavbar />
      <main
        id="main-content"
        className={cn(
          "min-h-[calc(100vh-88px)]",
          isLandingPage
            ? "bg-[linear-gradient(180deg,#fbfcfe_0%,#f7f9fc_44%,#eefaf7_100%)]"
            : isLegalPage
              ? "bg-[radial-gradient(circle_at_top_left,_rgba(0,200,151,0.09),_transparent_24%),linear-gradient(180deg,#eefbf8_0%,#f7f9fc_44%,#eef6fb_100%)]"
            : isBrowsePage
              ? "bg-[radial-gradient(circle_at_top_right,_rgba(0,200,151,0.08),_transparent_30%),radial-gradient(circle_at_top_left,_rgba(15,42,71,0.08),_transparent_34%),linear-gradient(180deg,#fbfcfe_0%,#f7f9fc_100%)]"
              : "bg-[linear-gradient(180deg,#f9fbfe_0%,#f7f9fc_100%)]"
        )}
      >
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
}
