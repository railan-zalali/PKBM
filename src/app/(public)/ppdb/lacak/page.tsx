import Link from "next/link";
import { Search, CheckCircle2, AlertCircle, ArrowLeft, LogIn } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";
import { PPDB_DOC_TYPES, buildSignedFileUrl } from "@/lib/storage";
import {
  PpdbRevisionPanel,
  type TrackDocRow,
} from "@/components/PpdbRevisionPanel";

export const dynamic = "force-dynamic";

export default async function LacakPpdbPage({
  searchParams,
}: {
  searchParams: Promise<{ regCode?: string; birthDate?: string }>;
}) {
  const params = await searchParams;
  const regCode = params.regCode?.trim().toUpperCase() ?? "";
  const birthDate = params.birthDate?.trim() ?? "";

  const application =
    regCode && birthDate
      ? await prisma.ppdbApplication.findFirst({
          where: { regCode, birthDate },
          include: { documents: true },
        })
      : null;

  const docRows: TrackDocRow[] = application
    ? PPDB_DOC_TYPES.filter(
        (def) =>
          def.requiredFor === "ALL" || application.entryType === "PINDAHAN",
      ).map((def) => {
        const found = application.documents.find((d) => d.docType === def.code);
        return {
          docType: def.code,
          label: def.label,
          required: true,
          uploaded: found
            ? {
                id: found.id,
                fileName: found.fileName,
                sizeBytes: found.sizeBytes,
                status: found.status,
                reviewNote: found.reviewNote,
                signedUrl: buildSignedFileUrl(found.fileKey, 300),
              }
            : undefined,
        };
      })
    : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <Link
        href="/ppdb"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke Formulir PPDB
      </Link>

      <div>
        <h1 className="font-display text-3xl font-extrabold text-slate-900">
          Lacak Status Pendaftaran & Revisi Berkas
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Masukkan Nomor Pendaftaran dan Tanggal Lahir untuk memantau verifikasi
          Operator PKBM atau mengunggah ulang berkas yang diminta.
        </p>
      </div>

      <form
        method="GET"
        className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-3"
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Nomor Pendaftaran
          </label>
          <input
            name="regCode"
            required
            defaultValue={regCode}
            placeholder="PPDB-2026-0001"
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm uppercase"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Tanggal Lahir
          </label>
          <input
            name="birthDate"
            type="date"
            required
            defaultValue={birthDate}
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <Search className="h-4 w-4" />
            Cek Status
          </button>
        </div>
        {process.env.NODE_ENV !== "production" && (
          <p className="text-xs text-slate-500 sm:col-span-3">
            Contoh uji coba dev: <span className="font-mono">PPDB-2026-0001</span>{" "}
            (Tgl Lahir <span className="font-mono">2001-03-15</span>) atau{" "}
            <span className="font-mono">PPDB-2026-0002</span> (
            <span className="font-mono">2011-07-08</span>).
          </p>
        )}
      </form>

      {regCode && birthDate && !application && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Data pendaftaran tidak ditemukan</p>
            <p className="mt-0.5 text-xs">
              Pastikan Nomor Pendaftaran dan Tanggal Lahir sesuai dengan saat
              mengisi formulir PPDB.
            </p>
          </div>
        </div>
      )}

      {application && (
        <div className="rounded-2xl border border-teal-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <p className="font-mono text-xs font-bold text-slate-500">
                {application.regCode}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {application.fullName}
              </h2>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ring-1 ${
                application.status === "DITERIMA"
                  ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                  : application.status === "PERLU_PERBAIKAN"
                    ? "bg-amber-50 text-amber-800 ring-amber-200"
                    : application.status === "DITOLAK"
                      ? "bg-red-50 text-red-800 ring-red-200"
                      : "bg-teal-50 text-teal-800 ring-teal-200"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {application.status.replace("_", " ")}
            </span>
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Program Pilihan</dt>
              <dd className="font-semibold text-slate-900">
                {application.programCode === "PAKET_B"
                  ? "Paket B (Setara SMP)"
                  : "Paket C (Setara SMA)"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Jalur Pembiayaan</dt>
              <dd className="font-semibold text-slate-900">
                {application.fundingRequest === "BOP_GRATIS"
                  ? "Pengajuan Subsidi BOP (Gratis)"
                  : "Mandiri / Kelas Pekerja"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tanggal Daftar</dt>
              <dd className="font-medium text-slate-700">
                {formatDateId(application.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Pembaruan Terakhir</dt>
              <dd className="font-medium text-slate-700">
                {formatDateId(application.updatedAt)}
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
            <p className="text-xs font-bold text-slate-700">
              Catatan Operator PKBM:
            </p>
            <p className="mt-1 text-slate-700">
              {application.reviewNotes ?? "Menunggu pemeriksaan berkas."}
            </p>
          </div>

          {application.status === "DITERIMA" && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
              <p>
                <strong>Selamat! Anda telah resmi diterima sebagai Warga Belajar.</strong>{" "}
                Silakan masuk ke Portal LMS menggunakan email & kata sandi awal yang
                dikirim Operator PKBM.
              </p>
              <Link
                href="/masuk"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 font-semibold text-white hover:bg-emerald-800"
              >
                <LogIn className="h-3.5 w-3.5" />
                Masuk LMS
              </Link>
            </div>
          )}

          <PpdbRevisionPanel
            regCode={application.regCode}
            birthDate={application.birthDate}
            canRevise={
              application.status === "PERLU_PERBAIKAN" ||
              application.status === "BARU"
            }
            docs={docRows}
          />
        </div>
      )}
    </div>
  );
}
