import { useEffect, useState, type CSSProperties } from "react";
import { Outlet } from "react-router-dom";

import { useSessionTimeout } from "../../hooks/useSessionTimeout";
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
      className="min-h-screen bg-gray-50 text-gray-900 transition-colors duration-200 ease-in-out dark:bg-gray-950 dark:text-gray-100"
      style={styles}
    >
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((current) => !current)} />

      <div className="min-h-screen transition-[padding] duration-200 ease-in-out md:pl-[var(--sidebar-width)]">
        <Topbar />

        <main className="min-h-screen px-4 pb-24 pt-16 sm:px-6 md:pb-8 lg:px-8">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
