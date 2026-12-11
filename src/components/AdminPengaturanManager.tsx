"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Users,
  Activity,
  KeyRound,
  Power,
  Plus,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export interface ManagedUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  isActive: boolean;
}

export interface AuditLogRow {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  summary: string;
  isResolved?: boolean;
  createdAtLabel: string;
}

export function AdminPengaturanManager({
  users,
  correctionRequests = [],
  logs,
  currentAdminId,
}: {
  users: ManagedUserRow[];
  correctionRequests?: AuditLogRow[];
  logs: AuditLogRow[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"users" | "tickets" | "audit">(
    correctionRequests.length > 0 ? "tickets" : "users",
  );
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [pwMap, setPwMap] = useState<Record<string, string>>({});
  const [staffForm, setStaffForm] = useState({
    name: "",
    email: "",
    phone: "",
    role: "ADMIN",
    password: "",
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  const visibleUsers =
    roleFilter === "ALL" ? users : users.filter((u) => u.role === roleFilter);

  async function postAction(payload: unknown, okText: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/pengaturan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Operasi gagal." });
        return false;
      }
      setNotice({ type: "ok", text: okText });
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("users")}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold sm:text-sm ${
            tab === "users"
              ? "bg-navy-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Users className="h-4 w-4" />
          Manajemen Akun & Reset Sandi ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("tickets")}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold sm:text-sm ${
            tab === "tickets"
              ? "bg-navy-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Tiket Koreksi Biodata ({correctionRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("audit")}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold sm:text-sm ${
            tab === "audit"
              ? "bg-navy-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Activity className="h-4 w-4" />
          Audit Log Aktivitas ({logs.length})
        </button>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {tab === "users" && (
        <div className="space-y-6">
          {/* Tambah Staf / Kepala PKBM */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postAction(
                { action: "createStaff", ...staffForm },
                `Akun ${staffForm.role} baru berhasil ditambahkan.`,
              );
              if (ok) {
                setStaffForm({
                  name: "",
                  email: "",
                  phone: "",
                  role: "ADMIN",
                  password: "",
                });
              }
            }}
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-5"
          >
            <div className="sm:col-span-5">
              <h2 className="font-display text-base font-bold text-slate-900">
                Tambah Akun Operator / Kepala PKBM
              </h2>
            </div>
            <input
              required
              value={staffForm.name}
              onChange={(e) =>
                setStaffForm({ ...staffForm, name: e.target.value })
              }
              placeholder="Nama Lengkap *"
              className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
            />
            <input
              required
              type="email"
              value={staffForm.email}
              onChange={(e) =>
                setStaffForm({ ...staffForm, email: e.target.value })
              }
              placeholder="Email Login *"
              className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
            />
            <select
              value={staffForm.role}
              onChange={(e) =>
                setStaffForm({ ...staffForm, role: e.target.value })
              }
              className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
            >
              <option value="ADMIN">Admin / Operator</option>
              <option value="KEPALA_PKBM">Kepala PKBM</option>
            </select>
            <input
              required
              minLength={6}
              value={staffForm.password}
              onChange={(e) =>
                setStaffForm({ ...staffForm, password: e.target.value })
              }
              placeholder="Sandi Awal (min 6) *"
              className="min-h-10 rounded-xl border border-slate-300 px-3 font-mono text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="h-4 w-4" /> Tambah Staf
            </button>
          </form>

          {/* Filter Role & Daftar Pengguna */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "ALL", label: "Semua Peran" },
              { key: "WARGA_BELAJAR", label: "Warga Belajar" },
              { key: "TUTOR", label: "Tutor" },
              { key: "ADMIN", label: "Admin / Operator" },
              { key: "KEPALA_PKBM", label: "Kepala PKBM" },
            ].map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRoleFilter(r.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  roleFilter === r.key
                    ? "bg-navy-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {visibleUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-display text-sm font-bold text-slate-900">
                      {u.name}
                    </span>
                    <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-bold text-navy-900">
                      {u.role}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        u.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {u.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    {u.email} {u.phone ? `• ${u.phone}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={pwMap[u.id] ?? ""}
                    onChange={(e) =>
                      setPwMap({ ...pwMap, [u.id]: e.target.value })
                    }
                    placeholder="Sandi baru..."
                    className="min-h-9 w-32 rounded-lg border border-slate-300 px-2.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy || (pwMap[u.id]?.length ?? 0) < 6}
                    onClick={async () => {
                      const ok = await postAction(
                        {
                          action: "resetPassword",
                          userId: u.id,
                          newPassword: pwMap[u.id],
                        },
                        `Kata sandi ${u.name} berhasil direset.`,
                      );
                      if (ok) setPwMap({ ...pwMap, [u.id]: "" });
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-navy-900 px-2.5 text-xs font-semibold text-navy-900 hover:bg-navy-50 disabled:opacity-40"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Reset Sandi
                  </button>
                  {u.id !== currentAdminId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        postAction(
                          {
                            action: "toggleActive",
                            userId: u.id,
                            isActive: !u.isActive,
                          },
                          `Status akun ${u.name} diperbarui.`,
                        )
                      }
                      className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                        u.isActive
                          ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                          : "bg-teal-700 text-white hover:bg-teal-800"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "tickets" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            Antrean Pengajuan Koreksi Biodata Dapodik Warga Belajar
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Tindak lanjuti koreksi NIK/NISN/Nama pada menu Master Akademik, lalu tandai selesai di sini.
          </p>
          {correctionRequests.length === 0 ? (
            <p className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-500">
              Tidak ada tiket koreksi biodata yang menunggu tindak lanjut.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 text-xs">
              {correctionRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        Menunggu Koreksi Operator
                      </span>
                      <span className="font-semibold text-slate-900">
                        {req.actorName} ({req.actorRole})
                      </span>
                      <span className="text-slate-400">• {req.createdAtLabel}</span>
                    </div>
                    <p className="text-slate-700">{req.summary}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      postAction(
                        { action: "resolveCorrection", auditLogId: req.id },
                        `Tiket koreksi biodata ${req.actorName} ditandai selesai.`,
                      )
                    }
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Tandai Selesai
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "audit" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            Audit Trail Keamanan & Transaksi Penting
          </h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {logs.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-navy-50 px-2 py-0.5 font-mono text-[11px] font-bold text-navy-900">
                      {l.action}
                    </span>
                    <span className="font-semibold text-slate-700">
                      {l.actorName} ({l.actorRole})
                    </span>
                  </div>
                  <p className="text-slate-700">{l.summary}</p>
                </div>
                <span className="text-slate-500">{l.createdAtLabel}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
