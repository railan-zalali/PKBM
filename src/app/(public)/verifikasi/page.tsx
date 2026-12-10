import { QrCode, ShieldCheck, AlertTriangle, Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function VerifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string }>;
}) {
  const params = await searchParams;
  const kode = params.kode?.trim().toUpperCase() ?? "";

  const doc = kode
    ? await prisma.digitalDocument.findFirst({
        where: {
          OR: [{ verifyCode: kode }, { docNumber: kode }],
        },
      })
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
            Masukkan Kode Verifikasi QR atau Nomor Surat untuk memastikan keabsahan
            Surat Keterangan Aktif, E-Rapor Kesetaraan, maupun SKL.
          </p>
        </div>
      </div>

      <form
        method="GET"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row"
      >
        <input
          name="kode"
          required
          defaultValue={kode}
          placeholder="Contoh: TM-2026-AKTIF-001"
          className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase"
        />
        <button
          type="submit"
          className="rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
        >
          Verifikasi Dokumen
        </button>
      </form>

      <p className="text-xs text-slate-500">
        Contoh kode uji coba:{" "}
        <a
          href="/verifikasi?kode=TM-2026-AKTIF-001"
          className="font-mono font-semibold text-navy-900 underline"
        >
          TM-2026-AKTIF-001
        </a>{" "}
        (Sah) atau{" "}
        <a
          href="/verifikasi?kode=TM-2026-RAPOR-002"
          className="font-mono font-semibold text-navy-900 underline"
        >
          TM-2026-RAPOR-002
        </a>{" "}
        (Menunggu Approval Kepala PKBM — coba setujui lewat Portal Kepala PKBM!).
      </p>

      {kode && !doc && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Dokumen tidak ditemukan dalam sistem kami</p>
            <p className="mt-0.5 text-xs">
              Periksa kembali kode verifikasi atau hubungi sekretariat resmi PKBM
              Tunas Mandiri.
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
          <div className="flex items-center gap-2.5">
            {doc.status === "VALID" ? (
              <ShieldCheck className="h-6 w-6 text-emerald-700" />
            ) : doc.status === "PENDING_APPROVAL" ? (
              <Clock className="h-6 w-6 text-amber-700" />
            ) : (
              <AlertTriangle className="h-6 w-6 text-red-700" />
            )}
            <h2 className="font-display text-lg font-bold text-slate-900">
              {doc.status === "VALID"
                ? "DOKUMEN SAH & TERVERIFIKASI"
                : doc.status === "PENDING_APPROVAL"
                  ? "DOKUMEN MENUNGGU PENGESAHAN KEPALA PKBM"
                  : "DOKUMEN DICABUT / TIDAK BERLAKU"}
            </h2>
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
              <dt className="text-xs text-slate-500">Nama Warga Belajar</dt>
              <dd className="font-semibold text-slate-900">{doc.recipientName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">NISN (Tersamarkan sebagian)</dt>
              <dd className="font-mono text-slate-700">
                {doc.recipientNisn.slice(0, 4)}****{doc.recipientNisn.slice(-2)}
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
                {doc.approvedBy
                  ? `${doc.approvedBy} (${doc.approvedAt ? formatDateId(doc.approvedAt) : "-"})`
                  : "Belum disahkan"}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
