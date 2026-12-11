"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogIn, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  { role: "Warga Belajar (Paket C)", email: "siswa@pkbm.id" },
  { role: "Tutor Mapel & Wali", email: "tutor@pkbm.id" },
  { role: "Admin / Operator PKBM", email: "admin@pkbm.id" },
  { role: "Kepala PKBM", email: "kepala@pkbm.id" },
];

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal masuk.");
        return;
      }
      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : null;
      router.push(safeNext ?? data.redirectTo);
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Email Akun
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@pkbm.id"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Kata Sandi
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          <span>{loading ? "Memverifikasi..." : "Masuk ke Portal"}</span>
        </button>
      </form>

      {(process.env.NODE_ENV !== "production" ||
        process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true") && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            Akun Demo Uji Coba (Password: pkbm123)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword("pkbm123");
                  setError("");
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-navy-900 hover:bg-navy-50"
              >
                <p className="font-semibold text-slate-900">{acc.role}</p>
                <p className="font-mono text-[11px] text-slate-500">{acc.email}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
