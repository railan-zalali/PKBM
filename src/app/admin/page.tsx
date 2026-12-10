import Link from "next/link";
import {
  Users,
  ClipboardCheck,
  Wallet,
  Database,
  ArrowRight,
  BookOpen,
  Globe,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function isDapodikComplete(s: {
  nik: string;
  nisn: string;
  motherName: string;
  birthPlace: string;
  birthDate: string;
}): boolean {
  return (
    /^\d{16}$/.test(s.nik) &&
    /^\d{10}$/.test(s.nisn) &&
    s.motherName.trim().length >= 2 &&
    s.birthPlace.trim().length >= 2 &&
    /^\d{4}-\d{2}-\d{2}$/.test(s.birthDate)
  );
}

export default async function AdminDashboardPage() {
  const [applications, students, classrooms, pendingInvoices, activeYear] =
    await Promise.all([
      prisma.ppdbApplication.findMany({
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { documents: true } } },
      }),
      prisma.studentProfile.findMany({
        include: { user: true },
        orderBy: { user: { name: "asc" } },
      }),
      prisma.classroom.findMany({
        include: {
          program: true,
          waliTutor: { include: { user: true } },
          _count: { select: { enrollments: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.invoice.count({
        where: { status: { in: ["UNPAID", "WAITING_VERIFICATION"] } },
      }),
      prisma.academicYear.findFirst({ where: { isActive: true } }),
    ]);

  const bopCount = students.filter((s) => s.fundingType === "BOP_GRATIS").length;
  const mandiriCount = students.length - bopCount;
  const newPpdbCount = applications.filter((a) => a.status === "BARU").length;
  const verifiedNotConverted = applications.filter(
    (a) => a.status === "TERVERIFIKASI" && !a.convertedStudentId,
  ).length;
  const completeDapodikCount = students.filter(isDapodikComplete).length;
  const dapodikPct =
    students.length > 0
      ? Math.round((completeDapodikCount / students.length) * 100)
      : 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Tahun Ajaran Aktif:{" "}
            {activeYear ? `${activeYear.name} (${activeYear.semester})` : "Belum disetel"}
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Dashboard Operasional PKBM
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/ppdb"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Verifikasi PPDB <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/admin/akademik"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Data Induk Akademik <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <ClipboardCheck className="h-4 w-4 text-amber-600" />
            Antrean PPDB Baru
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-navy-900">
            {newPpdbCount} / {applications.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {verifiedNotConverted} siap dikonversi ke Warga Belajar
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Users className="h-4 w-4 text-teal-700" />
            Warga Belajar Aktif
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {students.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {bopCount} BOP Gratis • {mandiriCount} Mandiri
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Wallet className="h-4 w-4 text-navy-900" />
            Tagihan SPP Aktif
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {pendingInvoices}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Menunggu pembayaran/verifikasi</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Database className="h-4 w-4 text-emerald-700" />
            Validasi Dapodik (F-PD)
          </p>
          <p
            className={`mt-2 font-display text-2xl font-extrabold ${
              dapodikPct === 100 ? "text-emerald-700" : "text-amber-600"
            }`}
          >
            {dapodikPct}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {completeDapodikCount}/{students.length} NIK, NISN & Ibu Kandung valid
          </p>
        </div>
      </section>

      {/* Shortcut Modules */}
      <section className="grid gap-4 md:grid-cols-3">
        <Link
          href="/admin/ppdb"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-amber-600/50"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-amber-600" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-slate-900">
            PPDB & Verifikasi Berkas
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Review berkas side-by-side, kelola gelombang, minta revisi berkas, dan
            konversi otomatis ke akun Warga Belajar.
          </p>
        </Link>

        <Link
          href="/admin/akademik"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-navy-900/50"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-900">
              <BookOpen className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-navy-900" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-slate-900">
            Data Induk Akademik
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Kelola Tahun Ajaran, Program, Mapel Umum/P5, Rombel & Wali Rombel,
            pemetaan Tutor, serta Direktori Warga Belajar.
          </p>
        </Link>

        <Link
          href="/admin/cms"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-700/50"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Globe className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-slate-900">
            CMS Website Publik
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Edit identitas NPSN/Akreditasi BAN-PDM, terbitkan berita/pengumuman
            akademik, dan atur daftar FAQ.
          </p>
        </Link>
      </section>

      {/* Rombel Ringkas */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Rombongan Belajar (Rombel) Aktif
          </h2>
          <Link
            href="/admin/akademik"
            className="text-xs font-semibold text-navy-900 hover:underline"
          >
            Kelola Rombel →
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {classrooms.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <p className="text-xs font-bold text-teal-700">{c.program.name}</p>
              <p className="mt-0.5 font-display text-sm font-bold text-slate-900">
                {c.name}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Wali Rombel: {c.waliTutor?.user.name ?? "Belum ditetapkan"} •{" "}
                {c._count.enrollments} Warga Belajar
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Checklist Kesiapan Dapodik */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Checklist Kesiapan Data Dapodik (F-PD)
          </h2>
          <Link
            href="/admin/akademik"
            className="text-xs font-semibold text-navy-900 hover:underline"
          >
            Edit Direktori →
          </Link>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Nama Warga Belajar</th>
                <th className="py-2 pr-4">NISN</th>
                <th className="py-2 pr-4">NIK (16 Digit)</th>
                <th className="py-2 pr-4">Ibu Kandung</th>
                <th className="py-2 pr-4">Jalur</th>
                <th className="py-2">Status Dapodik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => {
                const valid = isDapodikComplete(s);
                return (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {s.user.name}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{s.nisn}</td>
                    <td className="py-2.5 pr-4 font-mono">{s.nik}</td>
                    <td className="py-2.5 pr-4">{s.motherName}</td>
                    <td className="py-2.5 pr-4">
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-700">
                        {s.fundingType === "BOP_GRATIS" ? "BOP Gratis" : "Mandiri"}
                      </span>
                    </td>
                    <td className="py-2.5">
                      {valid ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Siap
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" /> Perlu Lengkapi
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
