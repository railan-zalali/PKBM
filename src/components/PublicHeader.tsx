"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { GraduationCap, Menu, X, ShieldCheck } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Beranda" },
  { href: "/profil", label: "Profil & Legalitas" },
  { href: "/program", label: "Program" },
  { href: "/berita", label: "Berita" },
  { href: "/verifikasi", label: "Verifikasi QR" },
  { href: "/kontak", label: "FAQ & Kontak" },
];

export function PublicHeader({
  institutionName,
  npsn,
  accreditation,
}: {
  institutionName: string;
  npsn: string;
  accreditation: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="bg-navy-900 px-4 py-1.5 text-xs text-blue-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
            Terdaftar Dapodik • NPSN {npsn} • Akreditasi {accreditation} (BAN-PDM)
          </span>
          <Link
            href="/ppdb/lacak"
            className="underline decoration-blue-300 underline-offset-2 hover:text-white"
          >
            Lacak Status PPDB →
          </Link>
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-base font-bold text-slate-900">
              {institutionName}
            </p>
            <p className="text-xs text-slate-500">Paket B (SMP) & Paket C (SMA)</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-navy-50 text-navy-900"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/ppdb"
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition ${
              pathname.startsWith("/ppdb")
                ? "bg-amber-800 ring-2 ring-amber-700/30"
                : "bg-amber-700 hover:bg-amber-800"
            }`}
          >
            Daftar PPDB
          </Link>
          <Link
            href="/masuk"
            className="rounded-lg border border-navy-900 px-3.5 py-2 text-sm font-semibold text-navy-900 transition hover:bg-navy-50"
          >
            Masuk LMS
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden"
          aria-label="Buka menu navigasi"
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Navigasi mobile">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${
                    active
                      ? "bg-navy-50 font-semibold text-navy-900"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              href="/ppdb"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center justify-center rounded-lg bg-amber-700 px-3 text-sm font-semibold text-white hover:bg-amber-800"
            >
              Daftar PPDB
            </Link>
            <Link
              href="/masuk"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center justify-center rounded-lg border border-navy-900 px-3 text-sm font-semibold text-navy-900"
            >
              Masuk LMS
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
