import { useEffect, useState, type CSSProperties } from "react";
import { Outlet } from "react-router-dom";

import { useSessionTimeout } from "../../hooks/useSessionTimeout";
import { usePageMeta } from "../../hooks/usePageMeta";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const SIDEBAR_STORAGE_KEY = "sidebar-collapsed";
const EXPANDED_WIDTH = 256;
const COLLAPSED_WIDTH = 72;

interface AdminLayoutProps {
  children?: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  useSessionTimeout();
  usePageMeta({
    title: "Admin console",
    description: "BorrowBox admin console for operations, payments, users, and settings.",
    noIndex: true
  });

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  });

  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
  }, [collapsed]);

  const sidebarWidth = collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH;
  const styles = {
    "--sidebar-width": `${sidebarWidth}px`
  } as CSSProperties;

  return (
    <div
      className="min-h-screen bg-[linear-gradient(180deg,#f9fbfe_0%,#f7f9fc_100%)] text-ink transition-colors duration-200 ease-in-out dark:bg-gray-950 dark:text-gray-100"
      style={styles}
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((current) => !current)} />

      <div className="min-h-screen transition-[padding] duration-200 ease-in-out md:pl-[var(--sidebar-width)]">
        <Topbar />

        <main id="main-content" className="min-h-screen px-4 pb-24 pt-20 sm:px-6 md:pb-8 lg:px-8">
          <div className="mx-auto w-full max-w-[1600px]">{children ?? <Outlet />}</div>
        </main>
      </div>
    </div>
  );
}
