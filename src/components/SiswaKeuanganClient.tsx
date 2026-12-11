"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ShieldCheck,
  Upload,
  Download,
  MessageCircle,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ExternalLink,
  Landmark,
} from "lucide-react";
import { compressDocumentFile, formatBytes } from "@/lib/image-compress";

export interface StudentInvoiceRow {
  id: string;
  title: string;
  period: string;
  amount: number;
  amountLabel: string;
  dueDate: string | null;
  status: string;
  proofNote: string | null;
  proofFileName: string | null;
  proofPreviewUrl: string | null;
  rejectionReason: string | null;
  receiptNumber: string | null;
  paidAtLabel: string | null;
}

export function SiswaKeuanganClient({
  studentName,
  nisn,
  fundingType,
  whatsappNumber,
  bankAccountInfo,
  invoices,
}: {
  studentName: string;
  nisn: string;
  fundingType: string;
  whatsappNumber: string;
  bankAccountInfo: string;
  invoices: StudentInvoiceRow[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  async function handleUploadProof(invoiceId: string, rawFile: File | undefined) {
    if (!rawFile) return;
    setBusyId(invoiceId);
    setNotice(null);
    try {
      const processed = await compressDocumentFile(rawFile);
      const fd = new FormData();
      fd.append("file", processed.file);
      fd.append(
        "proofNote",
        noteMap[invoiceId] ||
          `Bukti transfer (${formatBytes(processed.compressedBytes)})`,
      );

      const res = await fetch(`/api/siswa/invoices/${invoiceId}/proof`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal mengunggah bukti transfer.",
        });
        return;
      }

      setNotice({
        type: "ok",
        text: "Bukti transfer terkirim! Operator PKBM akan segera memverifikasi dan menerbitkan kuitansi.",
      });
      router.refresh();
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal memproses berkas.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner Jalur Pembiayaan */}
      {fundingType === "BOP_GRATIS" ? (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-7 w-7 shrink-0 text-teal-700" />
            <div>
              <h2 className="font-display text-lg font-bold text-teal-950">
                Status: Bebas Biaya Pendidikan — Penerima Subsidi BOP Kesetaraan
              </h2>
              <p className="mt-1 text-sm text-teal-900">
                Anda tercatat sebagai penerima Bantuan Operasional Penyelenggaraan
                (BOP) Pendidikan Kesetaraan Kemendikdasmen. Tidak ada tagihan SPP
                bulanan yang dibebankan selama masa studi aktif.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-navy-900/15 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-900">
                <Landmark className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Jalur Mandiri / Kelas Pekerja
                </p>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Rekening Resmi Pembayaran SPP PKBM
                </h2>
                <p className="mt-1 font-mono text-sm font-bold text-navy-900">
                  {bankAccountInfo}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Cantumkan NISN ({nisn}) pada berita transfer, lalu unggah foto
                  struk di bawah ini.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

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

      {/* Daftar Tagihan */}
      <div className="space-y-3">
        {invoices.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Tidak ada data tagihan pada akun Anda.
          </div>
        ) : (
          invoices.map((inv) => {
            const waText = encodeURIComponent(
              `Halo Admin PKBM, saya ${studentName} (NISN ${nisn}) telah mengunggah bukti pembayaran untuk "${inv.title}" (${inv.amountLabel}). Mohon verifikasinya.`,
            );
            return (
              <div
                key={inv.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-base font-bold text-slate-900">
                      {inv.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      Periode {inv.period}
                      {inv.dueDate ? ` • Jatuh tempo: ${inv.dueDate}` : ""}
                    </p>
                    <p className="mt-1 font-mono text-base font-extrabold text-navy-900">
                      {inv.amountLabel}
                    </p>
                  </div>

                  {inv.status === "PAID" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> LUNAS
                    </span>
                  ) : inv.status === "WAIVED_BOP" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800">
                      <ShieldCheck className="h-3.5 w-3.5" /> SUBSIDI BOP
                    </span>
                  ) : inv.status === "WAITING_VERIFICATION" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                      <Clock className="h-3.5 w-3.5" /> MENUNGGU VERIFIKASI
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
                      BELUM DIBAYAR
                    </span>
                  )}
                </div>

                {inv.rejectionReason && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-bold">Bukti Transfer Ditolak:</p>
                      <p>{inv.rejectionReason}</p>
                    </div>
                  </div>
                )}

                {inv.proofNote && (
                  <p className="mt-2 text-xs text-slate-600">
                    Catatan: {inv.proofNote}
                  </p>
                )}

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {inv.proofPreviewUrl && (
                      <a
                        href={inv.proofPreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Lihat Struk <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    {inv.status === "PAID" && (
                      <a
                        href={`/api/documents/receipt/${inv.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Unduh Kuitansi PDF ({inv.receiptNumber ?? "Sah"})
                      </a>
                    )}
                  </div>

                  {(inv.status === "UNPAID" ||
                    inv.status === "WAITING_VERIFICATION") && (
                    <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                      <input
                        type="text"
                        value={noteMap[inv.id] ?? ""}
                        onChange={(e) =>
                          setNoteMap({ ...noteMap, [inv.id]: e.target.value })
                        }
                        placeholder="Nama pengirim / bank (opsional)"
                        className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs sm:w-52"
                      />
                      <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-xs font-semibold text-white hover:bg-navy-800">
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {busyId === inv.id
                            ? "Mengunggah..."
                            : inv.status === "WAITING_VERIFICATION"
                              ? "Ganti Bukti"
                              : "Unggah Bukti Transfer"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="sr-only"
                          disabled={busyId !== null}
                          onChange={(e) =>
                            handleUploadProof(inv.id, e.target.files?.[0])
                          }
                        />
                      </label>
                      <a
                        href={`https://wa.me/${whatsappNumber}?text=${waText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-700 px-3 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Konfirmasi WA
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
