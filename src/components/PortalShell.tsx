"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  MoreHorizontal,
  X,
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
  const [moreOpen, setMoreOpen] = useState(false);
  const [examFocusMode, setExamFocusMode] = useState(false);

  // Close mobile drawer automatically on route change
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  // Listen for CBT active room distraction-free focus mode
  useEffect(() => {
    const syncFocus = () => {
      setExamFocusMode(document.body.dataset.cbtFocus === "true");
    };
    syncFocus();
    window.addEventListener("pkbm-cbt-focus-change", syncFocus);
    return () => window.removeEventListener("pkbm-cbt-focus-change", syncFocus);
  }, [pathname]);

  // Escape key closes mobile drawer
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      if (typeof window !== "undefined" && "caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.includes("pages"))
            .map((k) => window.caches.delete(k)),
        );
      }
      if (typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: "CLEAR_USER_CACHE",
        });
      }
    } catch {
      // Proceed with logout even if CacheStorage is restricted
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

  // Distraction-free CBT Exam Room layout: hide portal chrome so single sticky exam header & buttons have 100% screen focus
  if (examFocusMode) {
    return (
      <div className="min-h-screen bg-slate-50">
        <main className="mx-auto max-w-4xl px-4 py-4">{children}</main>
      </div>
    );
  }

  const hasOverflowMobileNav = navItems.length > 5;
  const primaryMobileItems = hasOverflowMobileNav
    ? navItems.slice(0, 4)
    : navItems;
  const overflowMobileItems = hasOverflowMobileNav ? navItems.slice(4) : [];
  const overflowActive = overflowMobileItems.some((item) => checkActive(item));
  const overflowBadgeTotal = overflowMobileItems.reduce(
    (sum, item) => sum + (Number(item.badge) || 0),
    0,
  );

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
                          : "bg-amber-50 text-amber-800"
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

      {/* Mobile "Lainnya" Bottom Sheet Drawer for 6+ menu items */}
      {moreOpen && hasOverflowMobileNav && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end bg-slate-950/45 backdrop-blur-[1px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu portal lainnya"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white px-4 pb-24 pt-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="font-display text-sm font-extrabold text-slate-900">
                  {userName}
                </p>
                <p className="text-xs text-slate-500">{userSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
                aria-label="Tutup menu lainnya"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Semua Menu {roleTitle}
            </p>

            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {navItems.map((item) => {
                const isActive = checkActive(item);
                const Icon = item.icon ? ICONS[item.icon] : null;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex min-h-12 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? "bg-navy-900 text-white"
                        : "border border-slate-100 bg-slate-50/70 text-slate-800 hover:bg-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {Icon && <Icon className="h-4 w-4 shrink-0" />}
                      <span>{item.label}</span>
                    </span>
                    {item.badge && item.badge !== "0" && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-amber-700 text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile-First Bottom Navigation Bar (4 primary + "Lainnya" drawer trigger when > 5 items) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white px-1.5 py-1.5 shadow-sm lg:hidden"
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
          {primaryMobileItems.map((item) => {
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
                  <span className="absolute right-1.5 top-1 rounded-full bg-amber-700 px-1.5 text-[10px] font-bold text-white">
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

          {hasOverflowMobileNav && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-label="Buka menu portal lainnya"
              className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-center text-[11px] font-semibold transition ${
                moreOpen || overflowActive
                  ? "bg-navy-900 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
              <span className="line-clamp-1">Lainnya</span>
              {overflowBadgeTotal > 0 && (
                <span className="absolute right-1.5 top-1 rounded-full bg-amber-700 px-1.5 text-[10px] font-bold text-white">
                  {overflowBadgeTotal}
                </span>
              )}
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
