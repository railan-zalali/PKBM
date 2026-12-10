import { redirect } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  Wallet,
  Award,
  Video,
  FileText,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateTotalSkk,
  formatDateId,
  formatRupiah,
  type LearningMode,
} from "@/lib/skk";
import { PortalShell } from "@/components/PortalShell";
import { ModuleToggleButton } from "@/components/ModuleToggleButton";

export const dynamic = "force-dynamic";

export default async function SiswaDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      user: true,
      enrollments: {
        include: {
          classroom: {
            include: {
              program: true,
              academicYear: true,
              teachingAssignments: {
                include: {
                  subject: true,
                  tutor: { include: { user: true } },
                  modules: {
                    where: { isPublished: true },
                    orderBy: { orderIndex: "asc" },
                  },
                  sessions: {
                    orderBy: { scheduledAt: "asc" },
                  },
                },
              },
            },
          },
        },
      },
      progress: true,
      attendances: { include: { session: true } },
      invoices: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!student) redirect("/masuk");

  const activeEnrollment = student.enrollments[0];
  const classroom = activeEnrollment?.classroom;
  const assignments = classroom?.teachingAssignments ?? [];
  const completedModuleIds = new Set(student.progress.map((p) => p.moduleId));

  const allModules = assignments.flatMap((a) => a.modules);
  const completedModules = allModules.filter((m) => completedModuleIds.has(m.id));
  const totalTargetSkk = assignments.reduce((s, a) => s + a.subject.targetSkk, 0);

  const skkActivities: Array<{ mode: LearningMode; jp: number }> = [
    ...completedModules.map((m) => ({
      mode: "MANDIRI" as const,
      jp: m.estimatedJp,
    })),
    ...student.attendances
      .filter((att) => att.status === "HADIR")
      .map((att) => ({
        mode: att.session.mode as LearningMode,
        jp: att.session.durationJp,
      })),
  ];
  const achievedSkk = calculateTotalSkk(skkActivities);
  const upcomingSessions = assignments.flatMap((a) =>
    a.sessions.map((s) => ({ ...s, subjectName: a.subject.name })),
  );

  const navItems = [
    { id: "dashboard", label: "Dashboard Belajar", href: "#ringkasan" },
    {
      id: "kelas",
      label: "Kelas & Modul Saya",
      href: "#kelas",
      badge: `${completedModules.length}/${allModules.length}`,
    },
    {
      id: "jadwal",
      label: "Jadwal & Presensi",
      href: "#jadwal",
      badge: String(upcomingSessions.length),
    },
    { id: "keuangan", label: "SPP / Subsidi BOP", href: "#keuangan" },
    { id: "ujian", label: "Ujian CBT (Sprint 4)", href: "#roadmap" },
    { id: "rapor", label: "Nilai & E-Rapor", href: "/verifikasi" },
  ];

  return (
    <PortalShell
      roleTitle="Portal Warga Belajar (LMS)"
      userName={student.user.name}
      userSubtitle={`NISN ${student.nisn} • ${classroom?.name ?? "Belum masuk rombel"}`}
      navItems={navItems}
      activeId="dashboard"
    >
      {/* Ringkasan Belajar */}
      <section id="ringkasan" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Award className="h-4 w-4 text-teal-700" />
            Capaian SKK Semester Ini
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-navy-900">
            {achievedSkk}{" "}
            <span className="text-sm font-semibold text-slate-500">
              / {totalTargetSkk || 8} SKK
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Gabungan Tatap Muka, Tutorial & Modul Mandiri
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <BookOpen className="h-4 w-4 text-navy-900" />
            Progres Modul Mandiri
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {completedModules.length} / {allModules.length} Modul
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tandai selesai setelah mempelajari modul di bawah
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Wallet className="h-4 w-4 text-amber-600" />
            Status Pembiayaan
          </p>
          <p className="mt-2 font-display text-lg font-extrabold text-teal-700">
            {student.fundingType === "BOP_GRATIS"
              ? "Gratis (Subsidi BOP)"
              : "Mandiri / Pekerja"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tahun Ajaran {classroom?.academicYear.name ?? "2026/2027"} (
            {classroom?.academicYear.semester ?? "GANJIL"})
          </p>
        </div>
      </section>

      {/* Kelas & Modul Saya */}
      <section id="kelas" className="space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Kelas, Modul Belajar & Projek P5 ({classroom?.name})
        </h2>

        {assignments.map((ta) => (
          <div
            key={ta.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    ta.subject.category === "PEMBERDAYAAN_P5"
                      ? "bg-amber-50 text-amber-700"
                      : "bg-navy-50 text-navy-900"
                  }`}
                >
                  {ta.subject.category === "PEMBERDAYAAN_P5"
                    ? "Pemberdayaan & P5"
                    : "Mapel Umum"}
                </span>
                <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                  {ta.subject.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Tutor: {ta.tutor.user.name} • Target {ta.subject.targetSkk} SKK
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {ta.modules.map((mod) => (
                <div
                  key={mod.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-900">{mod.title}</p>
                    <p className="text-xs text-slate-600">{mod.summary}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {mod.attachmentName ?? "Modul Teks"}
                      </span>
                      <span>Estimasi Mandiri: {mod.estimatedJp} JP</span>
                    </div>
                  </div>
                  <ModuleToggleButton
                    moduleId={mod.id}
                    initialCompleted={completedModuleIds.has(mod.id)}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Jadwal Sesi Blended */}
      <section id="jadwal" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
          <CalendarClock className="h-5 w-5 text-navy-900" />
          Jadwal Tatap Muka & Tutorial Daring
        </h2>
        <div className="mt-4 space-y-3">
          {upcomingSessions.map((sess) => (
            <div
              key={sess.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-700">
                    {sess.mode.replace("_", " ")} ({sess.durationJp} JP)
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatDateId(sess.scheduledAt)}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {sess.title}
                </p>
                <p className="text-xs text-slate-500">{sess.subjectName}</p>
              </div>
              {sess.meetingUrl ? (
                <a
                  href={sess.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Video className="h-4 w-4" />
                  Gabung Kelas Daring
                </a>
              ) : (
                <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
                  Hadir di Ruang Belajar PKBM
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Tagihan SPP / BOP */}
      <section id="keuangan" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Administrasi SPP & Status Subsidi BOP
        </h2>
        <div className="mt-4 space-y-3">
          {student.invoices.map((inv) => (
            <div
              key={inv.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">{inv.title}</p>
                <p className="text-xs text-slate-500">
                  Periode {inv.period} • {formatRupiah(inv.amount)}
                </p>
                {inv.proofNote && (
                  <p className="mt-1 text-xs text-teal-700">{inv.proofNote}</p>
                )}
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                {inv.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </PortalShell>
  );
}
