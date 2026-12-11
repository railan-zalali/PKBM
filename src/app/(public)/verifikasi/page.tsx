import Link from "next/link";
import { QrCode, ShieldCheck, AlertTriangle, Clock } from "lucide-react";
import { getRequestOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";
import { generateQrDataUri } from "@/lib/qr";

export const dynamic = "force-dynamic";

export default async function VerifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string }>;
}) {
  const params = await searchParams;
  const kode = params.kode?.trim().toUpperCase() ?? "";

  const [origin, institution, doc] = await Promise.all([
    getRequestOrigin(),
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    kode
      ? prisma.digitalDocument.findFirst({
          where: {
            OR: [{ verifyCode: kode }, { docNumber: kode }],
          },
        })
      : Promise.resolve(null),
  ]);

  const qrUri = doc
    ? generateQrDataUri(`${origin}/verifikasi/${doc.verifyCode}`)
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-white">
          <QrCode className="h-6 w-6" />
        </span>
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">
            Verifikasi Keaslian Dokumen PKBM
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pindai QR Code atau masukkan Kode Verifikasi / Nomor Surat untuk
            memastikan keabsahan Surat Keterangan Aktif, E-Rapor Kesetaraan, SKL,
            maupun Sertifikat Keterampilan.
          </p>
        </div>
      </div>

      <form
        method="GET"
        action="/verifikasi"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row"
      >
        <input
          name="kode"
          required
          defaultValue={kode}
          placeholder="Contoh: TM-2026-AKTIF-001"
          className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3.5 font-mono text-sm uppercase"
        />
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800"
        >
          Verifikasi Dokumen
        </button>
      </form>

      <p className="text-xs text-slate-500">
        Contoh tautan QR resmi:{" "}
        <Link
          href="/verifikasi/TM-2026-AKTIF-001"
          className="font-mono font-semibold text-navy-900 underline"
        >
          TM-2026-AKTIF-001
        </Link>{" "}
        (Surat Aktif Sah),{" "}
        <Link
          href="/verifikasi/TM-2026-RAPOR-001"
          className="font-mono font-semibold text-navy-900 underline"
        >
          TM-2026-RAPOR-001
        </Link>{" "}
        (E-Rapor Sah), atau{" "}
        <Link
          href="/verifikasi/TM-2026-RAPOR-002"
          className="font-mono font-semibold text-navy-900 underline"
        >
          TM-2026-RAPOR-002
        </Link>{" "}
        (Menunggu TTD Kepala PKBM).
      </p>

      {kode && !doc && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Dokumen tidak ditemukan dalam sistem kami</p>
            <p className="mt-0.5 text-xs">
              Periksa kembali kode verifikasi atau hubungi sekretariat resmi{" "}
              {institution?.name ?? "PKBM Tunas Mandiri"}.
            </p>
          </div>
        </div>
      )}

      {doc && (
        <div
          className={`rounded-2xl border p-6 shadow-xs ${
            doc.status === "VALID"
              ? "border-emerald-200 bg-emerald-50/70"
              : doc.status === "PENDING_APPROVAL"
                ? "border-amber-200 bg-amber-50/70"
                : "border-red-200 bg-red-50/70"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              {doc.status === "VALID" ? (
                <ShieldCheck className="h-7 w-7 text-emerald-700" />
              ) : doc.status === "PENDING_APPROVAL" ? (
                <Clock className="h-7 w-7 text-amber-700" />
              ) : (
                <AlertTriangle className="h-7 w-7 text-red-700" />
              )}
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {doc.status === "VALID"
                    ? "DOKUMEN SAH & TERVERIFIKASI"
                    : doc.status === "PENDING_APPROVAL"
                      ? "DOKUMEN MENUNGGU PENGESAHAN KEPALA PKBM"
                      : "DOKUMEN DICABUT / TIDAK BERLAKU"}
                </h2>
                <p className="text-xs text-slate-600">
                  Diterbitkan oleh {institution?.name ?? "PKBM Tunas Mandiri"} •
                  NPSN {institution?.npsn ?? "P9984210"}
                </p>
              </div>
            </div>

            {qrUri && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrUri}
                alt={`QR ${doc.verifyCode}`}
                className="h-20 w-20 rounded-xl border border-slate-200 bg-white p-1.5"
              />
            )}
          </div>

          <dl className="mt-4 grid gap-3 rounded-xl bg-white p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Judul Dokumen</dt>
              <dd className="font-semibold text-slate-900">{doc.title}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Nomor Surat / Kode QR</dt>
              <dd className="font-mono text-xs font-bold text-navy-900">
                {doc.docNumber} ({doc.verifyCode})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Nama Pemilik Dokumen</dt>
              <dd className="font-semibold text-slate-900">
                {doc.recipientName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">
                NISN (Disamarkan sesuai UU PDP)
              </dt>
              <dd className="font-mono text-slate-700">
                {`${doc.recipientNisn.slice(0, 4)}****${doc.recipientNisn.slice(-2)}`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Program & Periode</dt>
              <dd className="text-slate-700">
                {doc.programName} • {doc.academicPeriod}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Disahkan Oleh</dt>
              <dd className="text-slate-700">
                {doc.status === "VALID" && doc.approvedBy
                  ? `${doc.approvedBy} (${
                      doc.approvedAt ? formatDateId(doc.approvedAt) : "-"
                    })`
                  : doc.status === "REVOKED"
                    ? "Dicabut oleh Lembaga"
                    : "Belum disahkan"}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
