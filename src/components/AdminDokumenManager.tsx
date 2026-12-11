"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  FileCheck2,
  Plus,
  Send,
  XCircle,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export interface AdminDocItem {
  id: string;
  docType: string;
  docNumber: string;
  verifyCode: string;
  title: string;
  recipientName: string;
  recipientNisn: string;
  programName: string;
  academicPeriod: string;
  status: string;
  requestedByStudent: boolean;
  requestNote: string | null;
  rejectionNote?: string | null;
  approvedBy: string | null;
  qrDataUri: string;
}

const ADMIN_DOC_STATUS_LABELS: Record<string, string> = {
  DRAFT_REQUEST: "Pengajuan Warga Belajar",
  PENDING_APPROVAL: "Menunggu TTD Kepala PKBM",
  VALID: "Sah (Ber-QR)",
  REJECTED: "Ditolak",
  REVOKED: "Dicabut",
};

export function AdminDokumenManager({
  documents,
  students,
}: {
  documents: AdminDocItem[];
  students: Array<{ id: string; name: string; nisn: string; classroomName: string }>;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState("ALL");
  const [form, setForm] = useState({
    studentId: students[0]?.id ?? "",
    docType: "SURAT_AKTIF",
    title: "Surat Keterangan Aktif Belajar",
    bodyText:
      "Adalah benar Warga Belajar aktif pada Program Pendidikan Kesetaraan di PKBM Tunas Mandiri dan terdaftar resmi pada Dapodik Kemendikdasmen.",
  });
  const [busy, setBusy] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionNoteInput, setRejectionNoteInput] = useState("");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  const visible =
    filter === "ALL" ? documents : documents.filter((d) => d.status === filter);

  async function callApi(payload: unknown, okText: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/dokumen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Operasi gagal." });
        return;
      }
      setNotice({ type: "ok", text: okText });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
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

      {/* Form Terbitkan Surat / E-Rapor */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          callApi(
            { action: "issueDocument", ...form },
            "Dokumen berhasil dibuat & dikirim ke antrean pengesahan QR Kepala PKBM.",
          );
        }}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
          <FileCheck2 className="h-4 w-4 text-navy-900" />
          Terbitkan E-Rapor / Surat Keterangan / SKL Baru (Penomoran & QR Otomatis)
        </h2>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Warga Belajar *
            </label>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.nisn}) — {s.classroomName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Jenis Dokumen *
            </label>
            <select
              value={form.docType}
              onChange={(e) => {
                const t = e.target.value;
                const defaultTitles: Record<string, string> = {
                  SURAT_AKTIF: "Surat Keterangan Aktif Belajar",
                  SKL: "Surat Keterangan Lulus (SKL) Pendidikan Kesetaraan",
                  SERTIFIKAT: "Sertifikat Pemberdayaan & Keterampilan P5",
                  RAPOR: "E-Rapor Kesetaraan Semester Berjalan",
                };
                setForm({
                  ...form,
                  docType: t,
                  title: defaultTitles[t] ?? form.title,
                });
              }}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            >
              <option value="SURAT_AKTIF">Surat Keterangan Aktif</option>
              <option value="SKL">Surat Keterangan Lulus (SKL)</option>
              <option value="SERTIFIKAT">Sertifikat Keterampilan / P5</option>
              <option value="RAPOR">Kompilasi E-Rapor Kesetaraan</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Judul Dokumen *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>
        </div>

        {form.docType !== "RAPOR" && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Isi Keterangan Surat
            </label>
            <textarea
              rows={2}
              value={form.bodyText}
              onChange={(e) => setForm({ ...form, bodyText: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={busy || students.length === 0}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Buat & Kirim ke Approval Kepala PKBM
        </button>
      </form>

      {/* Filter & Daftar Dokumen */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "ALL", label: "Semua Dokumen" },
          { key: "DRAFT_REQUEST", label: "Pengajuan Warga Belajar" },
          { key: "PENDING_APPROVAL", label: "Menunggu TTD Kepala PKBM" },
          { key: "VALID", label: "Sah (Ber-QR)" },
          { key: "REJECTED", label: "Ditolak" },
          { key: "REVOKED", label: "Dicabut" },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === f.key
                ? "bg-navy-900 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.map((doc) => (
          <div
            key={doc.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={doc.qrDataUri}
                alt={`QR ${doc.verifyCode}`}
                className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 p-1"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-navy-900">
                    {doc.verifyCode}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      doc.status === "VALID"
                        ? "bg-emerald-100 text-emerald-800"
                        : doc.status === "PENDING_APPROVAL"
                          ? "bg-amber-100 text-amber-800"
                          : doc.status === "DRAFT_REQUEST"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-red-100 text-red-700"
                    }`}
                  >
                    {ADMIN_DOC_STATUS_LABELS[doc.status] ?? doc.status}
                  </span>
                </div>
                <p className="mt-0.5 font-display text-sm font-bold text-slate-900">
                  {doc.title}
                </p>
                <p className="text-xs text-slate-600">
                  {doc.recipientName} (NISN {doc.recipientNisn}) • No.{" "}
                  {doc.docNumber}
                </p>
                {doc.requestNote && (
                  <p className="mt-1 text-xs font-medium text-blue-800">
                    Keperluan Permintaan: &ldquo;{doc.requestNote}&rdquo;
                  </p>
                )}
                {doc.rejectionNote && (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    Alasan Ditolak: &ldquo;{doc.rejectionNote}&rdquo;
                  </p>
                )}
                {rejectingId === doc.id && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      value={rejectionNoteInput}
                      onChange={(e) => setRejectionNoteInput(e.target.value)}
                      placeholder="Alasan penolakan (contoh: SPP belum lunas / belum lulus)"
                      className="min-h-9 w-64 rounded-xl border border-red-300 px-3 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy || rejectionNoteInput.trim().length < 3}
                      onClick={async () => {
                        await callApi(
                          {
                            action: "rejectRequest",
                            documentId: doc.id,
                            rejectionNote: rejectionNoteInput.trim(),
                          },
                          "Permohonan surat ditolak beserta catatan alasan.",
                        );
                        setRejectingId(null);
                        setRejectionNoteInput("");
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Konfirmasi Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingId(null);
                        setRejectionNoteInput("");
                      }}
                      className="inline-flex min-h-9 items-center rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/documents/pdf/${encodeURIComponent(doc.verifyCode)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-navy-900 px-3 text-xs font-semibold text-navy-900 hover:bg-navy-50"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </a>
              <Link
                href={`/verifikasi/${encodeURIComponent(doc.verifyCode)}`}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cek QR <ExternalLink className="h-3 w-3" />
              </Link>
              {doc.status === "DRAFT_REQUEST" && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callApi(
                        { action: "forwardToKepala", documentId: doc.id },
                        "Permintaan surat diberi nomor resmi & diteruskan ke Kepala PKBM.",
                      )
                    }
                    className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Send className="h-3.5 w-3.5" /> Proses & Ajukan TTD
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setRejectingId(doc.id);
                      setRejectionNoteInput("");
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Tolak
                  </button>
                </>
              )}
              {doc.status === "VALID" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    callApi(
                      { action: "revokeDocument", documentId: doc.id },
                      "Dokumen dicabut dan dinyatakan tidak berlaku di halaman verifikasi publik.",
                    )
                  }
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <XCircle className="h-3.5 w-3.5" /> Cabut
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
