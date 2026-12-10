"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Upload,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
} from "lucide-react";
import { compressDocumentFile, formatBytes } from "@/lib/image-compress";

export interface TrackDocRow {
  docType: string;
  label: string;
  required: boolean;
  uploaded?: {
    id: string;
    fileName: string;
    sizeBytes: number;
    status: string;
    reviewNote: string | null;
    signedUrl: string;
  };
}

export function PpdbRevisionPanel({
  regCode,
  birthDate,
  canRevise,
  docs,
}: {
  regCode: string;
  birthDate: string;
  canRevise: boolean;
  docs: TrackDocRow[];
}) {
  const router = useRouter();
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  async function handleUpload(docType: string, rawFile: File | undefined) {
    if (!rawFile) return;
    setBusyDoc(docType);
    setMessage(null);
    try {
      const processed = await compressDocumentFile(rawFile);
      const fd = new FormData();
      fd.append("regCode", regCode);
      fd.append("birthDate", birthDate);
      fd.append("docType", docType);
      fd.append("file", processed.file);

      const res = await fetch("/api/ppdb/revisi", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          type: "err",
          text: data.error ?? "Gagal mengunggah berkas perbaikan.",
        });
        return;
      }
      setMessage({
        type: "ok",
        text: data.reopenedForReview
          ? "Berkas perbaikan terkirim! Status pendaftaran Anda kembali masuk antrean verifikasi Operator PKBM."
          : `Berkas berhasil diunggah (${formatBytes(processed.compressedBytes)}).`,
      });
      router.refresh();
    } catch (err) {
      setMessage({
        type: "err",
        text:
          err instanceof Error ? err.message : "Gagal memproses berkas unggahan.",
      });
    } finally {
      setBusyDoc(null);
    }
  }

  return (
    <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
      <div>
        <h3 className="font-display text-sm font-bold text-slate-900">
          Status Berkas Persyaratan
        </h3>
        <p className="text-xs text-slate-500">
          {canRevise
            ? "Jika ada berkas bertanda Perlu Perbaikan atau Belum Diunggah, Anda dapat mengunggah ulang langsung di bawah ini."
            : "Berkas Anda tersimpan di penyimpanan privat PKBM dan dapat dipratinjau dengan tautan sementara (5 menit)."}
        </p>
      </div>

      {message && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            message.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="space-y-2.5">
        {docs.map((item) => {
          const st = item.uploaded?.status ?? "MISSING";
          const allowUpload =
            canRevise && (st === "NEEDS_REVISION" || st === "MISSING" || st === "PENDING");
          return (
            <div
              key={item.docType}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
                st === "NEEDS_REVISION"
                  ? "border-amber-300 bg-amber-50/70"
                  : st === "VALID"
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold text-slate-900">{item.label}</p>
                  {st === "VALID" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Valid
                    </span>
                  )}
                  {st === "NEEDS_REVISION" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      <AlertTriangle className="h-3 w-3" /> Perlu Diunggah Ulang
                    </span>
                  )}
                  {st === "PENDING" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      <Clock className="h-3 w-3" /> Menunggu Verifikasi
                    </span>
                  )}
                  {st === "MISSING" && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                      Belum Diunggah
                    </span>
                  )}
                </div>

                {item.uploaded && (
                  <p className="text-[11px] text-slate-600">
                    {item.uploaded.fileName} ({formatBytes(item.uploaded.sizeBytes)})
                  </p>
                )}
                {item.uploaded?.reviewNote && (
                  <p className="text-xs font-medium text-amber-900">
                    Catatan: {item.uploaded.reviewNote}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.uploaded && (
                  <a
                    href={item.uploaded.signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Lihat
                  </a>
                )}

                {allowUpload && (
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-navy-900 px-3 text-xs font-semibold text-white hover:bg-navy-800">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {busyDoc === item.docType
                        ? "Mengunggah..."
                        : st === "NEEDS_REVISION"
                          ? "Unggah Perbaikan"
                          : item.uploaded
                            ? "Ganti Berkas"
                            : "Unggah Berkas"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      disabled={busyDoc !== null}
                      onChange={(e) =>
                        handleUpload(item.docType, e.target.files?.[0])
                      }
                    />
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
