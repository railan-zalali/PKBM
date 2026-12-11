"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  GraduationCap,
  LogOut,
  Home,
  LayoutDashboard,
  ClipboardCheck,
  BookOpen,
  Globe,
  CalendarClock,
  Wallet,
  FileCheck2,
  Users,
  MonitorCheck,
} from "lucide-react";

export type PortalIconName =
  | "dashboard"
  | "ppdb"
  | "akademik"
  | "cms"
  | "book"
  | "calendar"
  | "wallet"
  | "check"
  | "users"
  | "cbt";

export interface PortalNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  href: string;
  badge?: string;
  icon?: PortalIconName;
  exact?: boolean;
}

const ICONS: Record<PortalIconName, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  ppdb: ClipboardCheck,
  akademik: BookOpen,
  cms: Globe,
  book: BookOpen,
  calendar: CalendarClock,
  wallet: Wallet,
  check: FileCheck2,
  users: Users,
  cbt: MonitorCheck,
};

export function PortalShell({
  institutionName = "PKBM Tunas Mandiri",
  roleTitle,
  userName,
  userSubtitle,
  navItems,
  activeId,
  children,
}: {
  institutionName?: string;
  roleTitle: string;
  userName: string;
  userSubtitle: string;
  navItems: PortalNavItem[];
  activeId?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    if (typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "CLEAR_USER_CACHE",
      });
    }
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/masuk");
    router.refresh();
  }

  function checkActive(item: PortalNavItem): boolean {
    if (item.href.startsWith("/")) {
      if (item.exact) return pathname === item.href;
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    }
    return item.id === activeId;
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20 lg:pb-0">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <p className="font-display text-sm font-bold text-slate-900">
                {institutionName}
              </p>
              <p className="text-xs font-medium text-teal-700">{roleTitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-900">{userName}</p>
              <p className="text-xs text-slate-500">{userSubtitle}</p>
            </div>
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Website</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[248px_1fr]">
        <aside className="hidden lg:block">
          <nav
            className="sticky top-20 space-y-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
            aria-label="Navigasi portal"
          >
            {navItems.map((item) => {
              const isActive = checkActive(item);
              const Icon = item.icon ? ICONS[item.icon] : null;
              const className = `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-navy-900 text-white shadow-xs"
                  : "text-slate-700 hover:bg-slate-100"
              }`;
              const content = (
                <>
                  <span className="flex items-center gap-2.5">
                    {Icon && <Icon className="h-4 w-4 shrink-0" />}
                    <span>{item.label}</span>
                  </span>
                  {item.badge && item.badge !== "0" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              );

              return item.href.startsWith("/") ? (
                <Link key={item.id} href={item.href} className={className}>
                  {content}
                </Link>
              ) : (
                <a key={item.id} href={item.href} className={className}>
                  {content}
                </a>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6">{children}</main>
      </div>

      {/* Mobile-First Bottom Navigation Bar (up to 5 items per PRD §6.1, 44px+ touch targets) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white px-1.5 py-1.5 shadow-sm lg:hidden"
        aria-label="Navigasi bawah mobile"
      >
        <div
          className={`mx-auto grid max-w-lg gap-1 ${
            navItems.length >= 5
              ? "grid-cols-5"
              : navItems.length === 4
                ? "grid-cols-4"
                : "grid-cols-3"
          }`}
        >
          {navItems.slice(0, 5).map((item) => {
            const isActive = checkActive(item);
            const Icon = item.icon ? ICONS[item.icon] : null;
            const className = `relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-center text-[11px] font-semibold transition ${
              isActive ? "bg-navy-50 text-navy-900" : "text-slate-600"
            }`;
            const content = (
              <>
                {Icon && <Icon className="h-4 w-4" />}
                <span className="line-clamp-1">{item.shortLabel ?? item.label}</span>
                {item.badge && item.badge !== "0" && (
                  <span className="absolute right-2 top-1 rounded-full bg-amber-600 px-1.5 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </>
            );
            return item.href.startsWith("/") ? (
              <Link key={item.id} href={item.href} className={className}>
                {content}
              </Link>
            ) : (
              <a key={item.id} href={item.href} className={className}>
                {content}
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
