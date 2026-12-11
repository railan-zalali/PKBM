import {
  Download,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Database,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function KepalaLaporanAkreditasiPage() {
  const [
    institution,
    tutors,
    students,
    programs,
    moduleCount,
    sessionCount,
    p5Count,
    examCount,
    validDocs,
  ] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.tutorProfile.findMany(),
    prisma.studentProfile.findMany(),
    prisma.program.findMany({
      include: { _count: { select: { subjects: true, classrooms: true } } },
    }),
    prisma.learningModule.count({ where: { isPublished: true } }),
    prisma.classSession.count(),
    prisma.assignment.count({ where: { type: "PROJEK_P5" } }),
    prisma.exam.count({ where: { isPublished: true } }),
    prisma.digitalDocument.count({ where: { status: "VALID" } }),
  ]);

  const nuptkCount = tutors.filter((t) => Boolean(t.nuptk)).length;
  const dapodikValid = students.filter(
    (s) => /^\d{16}$/.test(s.nik) && /^\d{10}$/.test(s.nisn),
  ).length;

  const checks = [
    {
      title: "Legalitas Satuan Pendidikan & Izin Operasional",
      detail: `NPSN ${institution?.npsn ?? "P9984210"} • Akreditasi ${
        institution?.accreditation ?? "A"
      } • Izin ${institution?.operationalPermit ?? "-"}`,
      ready: Boolean(institution?.npsn),
    },
    {
      title: "Kualifikasi Akademik & NUPTK Pendidik (Tutor)",
      detail: `${tutors.length} Tutor terdaftar (${nuptkCount} ber-NUPTK aktif)`,
      ready: tutors.length > 0,
    },
    {
      title: "Kurikulum Merdeka Kesetaraan (Mapel Umum & Pemberdayaan)",
      detail: programs
        .map((p) => `${p.name}: ${p._count.subjects} Mapel, ${p._count.classrooms} Rombel`)
        .join(" • "),
      ready: programs.length >= 2,
    },
    {
      title: "Pelaksanaan Blended Learning & Modul Mandiri",
      detail: `${moduleCount} Modul digital terbit & ${sessionCount} sesi Tatap Muka/Tutorial terekam`,
      ready: moduleCount > 0 && sessionCount > 0,
    },
    {
      title: "Keterlibatan Projek Pemberdayaan & Keterampilan (P5)",
      detail: `${p5Count} Projek P5 vokasi/kewirausahaan aktif dengan portofolio warga belajar`,
      ready: p5Count > 0,
    },
    {
      title: "Evaluasi CBT Standar AKM & Persiapan UPK",
      detail: `${examCount} Ujian CBT mendukung 4 tipe soal (PG, PG Kompleks, Isian, Esai)`,
      ready: examCount > 0,
    },
    {
      title: "Validitas Biodata Induk Dapodik (F-PD)",
      detail: `${dapodikValid} dari ${students.length} Warga Belajar lengkap NIK 16 digit & NISN 10 digit`,
      ready: dapodikValid === students.length,
    },
    {
      title: "Penerbitan E-Rapor & Surat Resmi Ber-QR Code",
      detail: `${validDocs} Dokumen resmi telah disahkan digital dan dapat dicek publik`,
      ready: validDocs > 0,
    },
  ];

  const readyCount = checks.filter((c) => c.ready).length;
  const scorePct = Math.round((readyCount / checks.length) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Penjaminan Mutu Eksternal
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Laporan Mutu & Kesiapan Akreditasi BAN-PDM
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Rekapitulasi otomatis bukti digital pembelajaran, pendidik, P5, dan
            dokumen lulusan untuk visitasi akreditasi PKBM.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/kepala/export?report=akreditasi&format=pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Borang PDF
          </a>
          <a
            href="/api/kepala/export?report=akreditasi&format=xlsx"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Excel (.xlsx)
          </a>
        </div>
      </div>

      {/* Skor Kesiapan */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50 p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-9 w-9 text-teal-700" />
          <div>
            <p className="text-xs font-bold uppercase text-teal-800">
              Indeks Kesiapan Bukti Digital BAN-PDM
            </p>
            <p className="font-display text-xl font-extrabold text-slate-900">
              {readyCount} / {checks.length} Komponen Terpenuhi ({scorePct}%)
            </p>
          </div>
        </div>
        <a
          href="/api/admin/dapodik/export?type=f-pd&format=xlsx"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-700 bg-white px-3.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
        >
          <Database className="h-3.5 w-3.5" /> Unduh Data Induk Dapodik (.xlsx)
        </a>
      </section>

      {/* Checklist 8 Indikator */}
      <section className="grid gap-3 md:grid-cols-2">
        {checks.map((item, idx) => (
          <div
            key={idx}
            className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div>
              <p className="font-display text-sm font-bold text-slate-900">
                {idx + 1}. {item.title}
              </p>
              <p className="mt-1 text-xs text-slate-600">{item.detail}</p>
            </div>
            {item.ready ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Siap
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" /> Lengkapi
              </span>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
