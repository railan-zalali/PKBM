"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Wallet,
  CheckCircle2,
  XCircle,
  Download,
  Plus,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";

export interface AdminInvoiceItem {
  id: string;
  studentId: string;
  studentName: string;
  nisn: string;
  classroomName: string;
  fundingType: string;
  title: string;
  period: string;
  amount: number;
  amountLabel: string;
  dueDate: string | null;
  status: string;
  proofNote: string | null;
  proofFileName: string | null;
  proofMimeType: string | null;
  proofPreviewUrl: string | null;
  rejectionReason: string | null;
  receiptNumber: string | null;
}

export interface StudentFundingRow {
  id: string;
  name: string;
  nisn: string;
  classroomName: string;
  fundingType: string;
}

export function AdminKeuanganManager({
  invoices,
  students,
  programs,
  stats,
}: {
  invoices: AdminInvoiceItem[];
  students: StudentFundingRow[];
  programs: Array<{ code: string; name: string }>;
  stats: {
    paidTotalLabel: string;
    unpaidTotalLabel: string;
    waitingCount: number;
    bopStudentCount: number;
    mandiriStudentCount: number;
  };
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<string>(
    stats.waitingCount > 0 ? "WAITING_VERIFICATION" : "ALL",
  );
  const [bulkForm, setBulkForm] = useState({
    title: "SPP Bulanan — Januari 2027",
    period: "2027-01",
    dueDate: "2027-01-15",
    programCode: "ALL",
  });
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  const visibleInvoices =
    filter === "ALL" ? invoices : invoices.filter((i) => i.status === filter);

  async function postAction(payload: unknown, okText: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/keuangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Operasi gagal." });
        return null;
      }
      setNotice({ type: "ok", text: okText });
      router.refresh();
      return data;
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkGenerate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/keuangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bulkGenerateSpp", ...bulkForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal membuat tagihan." });
        return;
      }
      setNotice({
        type: "ok",
        text: `Berhasil menerbitkan ${data.createdCount} tagihan SPP Mandiri (${data.skippedBopCount} penerima BOP otomatis dibebaskan, ${data.skippedExistingCount} sudah ada di periode ini).`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Keuangan */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Penerimaan SPP Terverifikasi
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-emerald-700">
            {stats.paidTotalLabel}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Menunggu Verifikasi Struk
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-amber-600">
            {stats.waitingCount} Bukti
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Tagihan Belum Lunas
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-slate-900">
            {stats.unpaidTotalLabel}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Kuota BOP vs Mandiri
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-teal-700">
            {stats.bopStudentCount} BOP • {stats.mandiriStudentCount} Mandiri
          </p>
        </div>
      </section>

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

      {/* Generator Tagihan Massal & Ekspor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Wallet className="h-4 w-4 text-navy-900" />
              Generate Tagihan SPP Massal (Khusus Jalur Mandiri)
            </h2>
            <p className="text-xs text-slate-500">
              Warga belajar penerima Subsidi BOP Gratis otomatis dikecualikan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/admin/keuangan?export=xlsx"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Download className="h-3.5 w-3.5" /> Ekspor Excel (.xlsx)
            </a>
            <a
              href="/api/admin/keuangan?export=csv"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
          </div>
        </div>

        <form
          onSubmit={handleBulkGenerate}
          className="mt-4 grid gap-3 sm:grid-cols-5"
        >
          <input
            required
            value={bulkForm.title}
            onChange={(e) => setBulkForm({ ...bulkForm, title: e.target.value })}
            placeholder="Judul Tagihan"
            className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs sm:col-span-2"
          />
          <input
            required
            value={bulkForm.period}
            onChange={(e) => setBulkForm({ ...bulkForm, period: e.target.value })}
            placeholder="Periode (2027-01)"
            className="min-h-10 rounded-xl border border-slate-300 px-3 font-mono text-xs"
          />
          <select
            value={bulkForm.programCode}
            onChange={(e) =>
              setBulkForm({ ...bulkForm, programCode: e.target.value })
            }
            className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
          >
            <option value="ALL">Semua Program</option>
            {programs.map((p) => (
              <option key={p.code} value={p.code}>
                Hanya {p.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Terbitkan Massal
          </button>
        </form>
      </section>

      {/* Filter & Antrean Verifikasi Tagihan */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "ALL", label: "Semua Tagihan" },
            { key: "WAITING_VERIFICATION", label: "Menunggu Verifikasi" },
            { key: "UNPAID", label: "Belum Dibayar" },
            { key: "PAID", label: "Lunas" },
            { key: "WAIVED_BOP", label: "Subsidi BOP" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === t.key
                  ? "bg-navy-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {visibleInvoices.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              Tidak ada tagihan pada filter ini.
            </div>
          ) : (
            visibleInvoices.map((inv) => (
              <div
                key={inv.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        {inv.studentName}
                      </span>
                      <span className="font-mono text-slate-500">
                        ({inv.nisn})
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {inv.classroomName}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-navy-900">
                      {inv.title} — {inv.amountLabel}
                    </p>
                    {inv.proofNote && (
                      <p className="mt-0.5 text-xs text-slate-600">
                        Catatan: {inv.proofNote}
                      </p>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      inv.status === "PAID"
                        ? "bg-emerald-100 text-emerald-800"
                        : inv.status === "WAITING_VERIFICATION"
                          ? "bg-amber-100 text-amber-800"
                          : inv.status === "WAIVED_BOP"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-red-100 text-red-700"
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>

                {inv.proofPreviewUrl &&
                  inv.status === "WAITING_VERIFICATION" &&
                  inv.proofMimeType?.startsWith("image/") && (
                    <div className="mt-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={inv.proofPreviewUrl}
                        alt="Bukti transfer"
                        className="max-h-48 rounded-xl border border-slate-200 bg-slate-50 object-contain"
                      />
                    </div>
                  )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap gap-2">
                    {inv.proofPreviewUrl && (
                      <a
                        href={inv.proofPreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Buka Bukti Transfer <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {inv.status === "PAID" && (
                      <a
                        href={`/api/documents/receipt/${inv.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <Download className="h-3.5 w-3.5" /> Kuitansi PDF (
                        {inv.receiptNumber})
                      </a>
                    )}
                  </div>

                  {inv.status !== "PAID" && inv.status !== "WAIVED_BOP" && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rejectReasons[inv.id] ?? ""}
                        onChange={(e) =>
                          setRejectReasons({
                            ...rejectReasons,
                            [inv.id]: e.target.value,
                          })
                        }
                        placeholder="Alasan jika ditolak..."
                        className="min-h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          postAction(
                            {
                              action: "verifyProof",
                              invoiceId: inv.id,
                              decision: "APPROVE",
                            },
                            `Pembayaran ${inv.studentName} disetujui & Kuitansi PDF diterbitkan!`,
                          )
                        }
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Setujui & Terbit Kuitansi
                      </button>
                      {inv.status === "WAITING_VERIFICATION" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            postAction(
                              {
                                action: "verifyProof",
                                invoiceId: inv.id,
                                decision: "REJECT",
                                rejectionReason: rejectReasons[inv.id],
                              },
                              `Bukti pembayaran ${inv.studentName} ditolak untuk diunggah ulang.`,
                            )
                          }
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Tolak
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Penetapan Jalur Subsidi BOP vs Mandiri */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-teal-700" />
          Penetapan Penerima Subsidi BOP Kesetaraan vs Mandiri
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Warga Belajar</th>
                <th className="py-2 pr-4">NISN</th>
                <th className="py-2 pr-4">Rombel</th>
                <th className="py-2">Jalur Pembiayaan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">
                    {s.name}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">{s.nisn}</td>
                  <td className="py-2.5 pr-4">{s.classroomName}</td>
                  <td className="py-2.5">
                    <select
                      value={s.fundingType}
                      disabled={busy}
                      onChange={(e) =>
                        postAction(
                          {
                            action: "setFundingType",
                            studentId: s.id,
                            fundingType: e.target.value,
                            waiveUnpaid: true,
                          },
                          `Jalur biaya ${s.name} diperbarui.`,
                        )
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="BOP_GRATIS">Subsidi BOP Gratis</option>
                      <option value="MANDIRI_BERBAYAR">Mandiri / Berbayar</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
