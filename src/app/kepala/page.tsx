import Link from "next/link";
import {
  Award,
  FileCheck2,
  Users,
  Wallet,
  ArrowRight,
  Activity,
  BookOpen,
  ShieldCheck,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  calculateTotalSkk,
  formatDateId,
  formatRupiah,
  pickActiveEnrollment,
  type LearningMode,
} from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function KepalaDashboardPage() {
  const [
    students,
    tutorCount,
    invoices,
    pendingDocs,
    validDocs,
    classrooms,
    recentLogs,
  ] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { status: "AKTIF" },
      include: {
        progress: { include: { module: true } },
        attendances: { include: { session: true } },
        enrollments: {
          where: { status: "AKTIF" },
          include: {
            classroom: {
              include: {
                program: true,
                academicYear: true,
                teachingAssignments: {
                  include: {
                    subject: true,
                    modules: { where: { isPublished: true }, select: { id: true, estimatedJp: true } },
                    sessions: { select: { id: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.tutorProfile.count(),
    prisma.invoice.findMany({ select: { amount: true, status: true } }),
    prisma.digitalDocument.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.digitalDocument.count({ where: { status: "VALID" } }),
    prisma.classroom.count(),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  const bopCount = students.filter((s) => s.fundingType === "BOP_GRATIS").length;
  const paketBStudents = students.filter(
    (s) => pickActiveEnrollment(s.enrollments)?.classroom.program.code === "PAKET_B",
  ).length;
  const paketCStudents = students.filter(
    (s) => pickActiveEnrollment(s.enrollments)?.classroom.program.code === "PAKET_C",
  ).length;

  const paidKas = invoices
    .filter((i) => i.status === "PAID")
    .reduce((s, i) => s + i.amount, 0);

  // Average SKK completion ratio across active students (scoped to active classroom modules/sessions)
  let skkRatioSum = 0;
  for (const st of students) {
    const activeEnr = pickActiveEnrollment(st.enrollments);
    const activeAssignments = activeEnr?.classroom.teachingAssignments ?? [];
    const target = activeAssignments.reduce(
      (acc, ta) => acc + ta.subject.targetSkk,
      0,
    );
    const classModuleMap = new Map(
      activeAssignments.flatMap((ta) => ta.modules.map((m) => [m.id, m.estimatedJp])),
    );
    const classSessionIds = new Set(
      activeAssignments.flatMap((ta) => ta.sessions.map((s) => s.id)),
    );
    const achieved = calculateTotalSkk([
      ...st.progress
        .filter((p) => classModuleMap.has(p.moduleId))
        .map((p) => ({
          mode: "MANDIRI" as const,
          jp: classModuleMap.get(p.moduleId) ?? p.module.estimatedJp,
        })),
      ...st.attendances
        .filter((a) => a.status === "HADIR" && classSessionIds.has(a.sessionId))
        .map((a) => ({
          mode: a.session.mode as LearningMode,
          jp: a.session.durationJp,
        })),
    ]);
    skkRatioSum += target > 0 ? Math.min(1, achieved / target) : 0;
  }
  const avgSkkPct =
    students.length > 0 ? Math.round((skkRatioSum / students.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Ringkasan Kinerja Satuan Pendidikan
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Dashboard Eksekutif Kepala PKBM
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/kepala/approval"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-700 px-4 text-xs font-semibold text-white hover:bg-amber-800"
          >
            Approval Dokumen QR ({pendingDocs})
          </Link>
          <Link
            href="/kepala/laporan"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Laporan Akreditasi <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Utama */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Users className="h-4 w-4 text-navy-900" />
            Warga Belajar Aktif
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-navy-900">
            {students.length}
          </p>
          <p className="text-xs text-slate-500">
            Paket B: {paketBStudents} • Paket C: {paketCStudents} ({classrooms} Rombel)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Award className="h-4 w-4 text-teal-700" />
            Rata-rata Capaian SKK
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-teal-700">
            {avgSkkPct}%
          </p>
          <p className="text-xs text-slate-500">
            Didampingi {tutorCount} Tutor Aktif
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Wallet className="h-4 w-4 text-emerald-700" />
            Kas SPP & Serapan BOP
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-emerald-700">
            {formatRupiah(paidKas)}
          </p>
          <p className="text-xs text-slate-500">
            {bopCount} Subsidi BOP • {students.length - bopCount} Mandiri
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <FileCheck2 className="h-4 w-4 text-amber-600" />
            Dokumen & E-Rapor QR
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {validDocs} Sah
          </p>
          <p className="text-xs text-amber-700">
            {pendingDocs} menunggu pengesahan Anda
          </p>
        </div>
      </section>

      {/* Modul Eksekutif */}
      <section className="grid gap-4 md:grid-cols-3">
        <Link
          href="/kepala/akademik"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-navy-900/50"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-900">
              <BookOpen className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-navy-900" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-slate-900">
            Monitoring Akademik & SKK
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Pantau kinerja pengajaran per Tutor, rata-rata Rombel, serta deteksi
            dini warga belajar berisiko tertinggal.
          </p>
        </Link>

        <Link
          href="/kepala/keuangan"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-700/50"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Wallet className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-teal-700" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-slate-900">
            Ringkasan Kas & BOP
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Laporan kas SPP bulanan, tunggakan per rombel, daftar penerima BOP,
            dan unduh laporan PDF/Excel.
          </p>
        </Link>

        <Link
          href="/kepala/laporan"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-amber-600/50"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-600" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-slate-900">
            Kesiapan Akreditasi BAN-PDM
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Skor pemenuhan 8 indikator mutu akreditasi PKBM siap unduh PDF A4 &
            Excel beserta ekspor Dapodik.
          </p>
        </Link>
      </section>

      {/* Jejak Audit Terbaru */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
          <Activity className="h-4 w-4 text-teal-700" />
          Jejak Audit Aktivitas Penting Lembaga
        </h2>
        <div className="mt-3 divide-y divide-slate-100 text-xs">
          {recentLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
            >
              <div>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-navy-900">
                  {log.action}
                </span>{" "}
                <span className="font-medium text-slate-800">{log.summary}</span>
              </div>
              <span className="text-slate-500">
                {log.actorName} • {formatDateId(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
