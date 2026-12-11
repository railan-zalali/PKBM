"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Download,
  ExternalLink,
  Send,
  ShieldCheck,
  Clock,
  GraduationCap,
  XCircle,
} from "lucide-react";

export interface StudentDocItem {
  id: string;
  docType: string;
  docNumber: string;
  verifyCode: string;
  title: string;
  academicPeriod: string;
  status: string;
  rejectionNote?: string | null;
  approvedAtLabel: string | null;
  qrDataUri: string;
}

const DOC_STATUS_LABELS: Record<string, string> = {
  DRAFT_REQUEST: "Menunggu Diproses Admin",
  PENDING_APPROVAL: "Menunggu TTD Kepala PKBM",
  VALID: "SAH",
  REJECTED: "Ditolak",
  REVOKED: "Dicabut",
};

export function SiswaDokumenClient({
  studentCard,
  documents,
}: {
  studentCard: {
    institutionName: string;
    npsn: string;
    name: string;
    nisn: string;
    birthInfo: string;
    programLabel: string;
    fundingLabel: string;
    cardQrDataUri: string;
  };
  documents: StudentDocItem[];
}) {
  const router = useRouter();
  const [docType, setDocType] = useState("SURAT_AKTIF");
  const [requestNote, setRequestNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  async function submitRequest(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/siswa/documents/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docType, requestNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal mengirim permohonan." });
        return;
      }
      setRequestNote("");
      setNotice({
        type: "ok",
        text: "Permohonan surat berhasil dikirim ke Operator PKBM untuk diproses & disahkan Kepala PKBM.",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Kartu Warga Belajar Digital */}
      <section className="overflow-hidden rounded-2xl border border-navy-900/20 bg-gradient-to-br from-navy-900 via-navy-800 to-teal-700 p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-200">
              <GraduationCap className="h-4 w-4" />
              KARTU WARGA BELAJAR DIGITAL • NPSN {studentCard.npsn}
            </div>
            <h2 className="font-display text-2xl font-extrabold">
              {studentCard.name}
            </h2>
            <p className="font-mono text-sm text-blue-100">
              NISN: {studentCard.nisn} • TTL: {studentCard.birthInfo}
            </p>
            <p className="text-xs text-teal-100">
              {studentCard.programLabel} • {studentCard.fundingLabel}
            </p>
            <p className="text-[11px] text-blue-200">
              {studentCard.institutionName} — Terdaftar Resmi Dapodik
            </p>
          </div>

          <div className="flex flex-col items-center rounded-xl bg-white p-2.5 text-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={studentCard.cardQrDataUri}
              alt="QR Kartu Warga Belajar"
              className="h-20 w-20"
            />
            <span className="mt-1 font-mono text-[10px] font-bold text-navy-900">
              {studentCard.nisn}
            </span>
          </div>
        </div>
      </section>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Daftar Surat & Dokumen Resmi */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Dokumen & Surat Keterangan Resmi Anda
        </h2>

        {documents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
            Belum ada dokumen yang diterbitkan. Gunakan formulir di bawah untuk
            mengajukan Surat Keterangan Aktif / Sertifikat.
          </div>
        ) : (
          documents.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={doc.qrDataUri}
                  alt={doc.verifyCode}
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 p-1"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-navy-900">
                      {doc.verifyCode}
                    </span>
                    {doc.status === "VALID" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        <ShieldCheck className="h-3 w-3" /> SAH
                      </span>
                    ) : doc.status === "REJECTED" || doc.status === "REVOKED" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                        <XCircle className="h-3 w-3" />{" "}
                        {DOC_STATUS_LABELS[doc.status] ?? doc.status}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        <Clock className="h-3 w-3" />{" "}
                        {DOC_STATUS_LABELS[doc.status] ?? doc.status}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-display text-sm font-bold text-slate-900">
                    {doc.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    No. {doc.docNumber} • {doc.academicPeriod}
                  </p>
                  {doc.status === "REJECTED" && doc.rejectionNote && (
                    <p className="mt-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                      Alasan Penolakan: {doc.rejectionNote}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {doc.status === "VALID" && (
                  <a
                    href={`/api/documents/pdf/${encodeURIComponent(doc.verifyCode)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-xs font-semibold text-white hover:bg-navy-800"
                  >
                    <Download className="h-3.5 w-3.5" /> Unduh PDF + QR
                  </a>
                )}
                <Link
                  href={`/verifikasi/${encodeURIComponent(doc.verifyCode)}`}
                  className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cek QR <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Form Pengajuan Permintaan Surat */}
      <form
        onSubmit={submitRequest}
        className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="font-display text-base font-bold text-slate-900">
          Ajukan Permintaan Surat Keterangan ke Admin PKBM
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Jenis Surat
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            >
              <option value="SURAT_AKTIF">Surat Keterangan Aktif Belajar</option>
              <option value="SERTIFIKAT">Sertifikat Keterampilan / P5</option>
              <option value="SKL">Surat Keterangan Lulus (SKL)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Keperluan Pengajuan *
            </label>
            <input
              required
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              placeholder="Contoh: Persyaratan administrasi HRD tempat kerja / pengajuan beasiswa"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          {busy ? "Mengirim..." : "Ajukan Permohonan Surat"}
        </button>
      </form>
    </div>
  );
}
