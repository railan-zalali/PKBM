import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  Wallet,
  Award,
  Video,
  ClipboardList,
  ArrowRight,
  MessageSquare,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateTotalSkk,
  formatDateId,
  formatRupiah,
  pickActiveEnrollment,
  type LearningMode,
} from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function SiswaDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      user: true,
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
                  tutor: { include: { user: true } },
                  modules: {
                    where: { isPublished: true },
                    orderBy: { orderIndex: "asc" },
                  },
                  sessions: { orderBy: { scheduledAt: "asc" } },
                  assignments: { orderBy: { dueAt: "asc" } },
                  _count: { select: { forumPosts: true } },
                },
              },
            },
          },
        },
      },
      progress: true,
      attendances: { include: { session: true } },
      invoices: { orderBy: { createdAt: "desc" } },
      submissions: true,
    },
  });

  if (!student) redirect("/masuk");

  const classroom = pickActiveEnrollment(student.enrollments)?.classroom;
  const teachingList = classroom?.teachingAssignments ?? [];
  const completedModuleIds = new Set(student.progress.map((p) => p.moduleId));
  const submissionByAssignment = new Map(
    student.submissions.map((s) => [s.assignmentId, s]),
  );

  const allModules = teachingList.flatMap((a) => a.modules);
  const completedModules = allModules.filter((m) => completedModuleIds.has(m.id));
  const totalTargetSkk = teachingList.reduce((s, a) => s + a.subject.targetSkk, 0);
  const activeSessionIds = new Set(
    teachingList.flatMap((a) => a.sessions.map((s) => s.id)),
  );

  const skkActivities: Array<{ mode: LearningMode; jp: number }> = [
    ...completedModules.map((m) => ({
      mode: "MANDIRI" as const,
      jp: m.estimatedJp,
    })),
    ...student.attendances
      .filter(
        (att) => att.status === "HADIR" && activeSessionIds.has(att.sessionId),
      )
      .map((att) => ({
        mode: att.session.mode as LearningMode,
        jp: att.session.durationJp,
      })),
  ];
  const achievedSkk = calculateTotalSkk(skkActivities);

  const upcomingSessions = teachingList.flatMap((a) =>
    a.sessions.map((s) => ({ ...s, subjectName: a.subject.name })),
  );

  const allTasks = teachingList
    .flatMap((ta) =>
      ta.assignments.map((asg) => ({
        ...asg,
        subjectName: ta.subject.name,
        teachingAssignmentId: ta.id,
        submission: submissionByAssignment.get(asg.id),
      })),
    )
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());

  const pendingTasks = allTasks.filter((t) => !t.submission);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Selamat Belajar, {student.user.name}
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Dashboard Warga Belajar
          </h1>
          <p className="text-xs text-slate-500">
            {classroom
              ? `${classroom.name} • Semester ${classroom.academicYear.semester} ${classroom.academicYear.name}`
              : "Menunggu penempatan Rombel oleh Operator PKBM"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/siswa/kelas"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Buka Kelas & Modul <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/siswa/projek"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-700 px-4 text-xs font-semibold text-white hover:bg-amber-800"
          >
            Tugas & Projek P5 ({pendingTasks.length})
          </Link>
        </div>
      </div>

      {/* Ringkasan Belajar */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Award className="h-4 w-4 text-teal-700" />
            Capaian SKK Semester
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-navy-900">
            {achievedSkk}{" "}
            <span className="text-sm font-semibold text-slate-500">
              / {totalTargetSkk || 8} SKK
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tatap Muka + Tutorial + Mandiri
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <BookOpen className="h-4 w-4 text-navy-900" />
            Progres Modul Mandiri
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {completedModules.length} / {allModules.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Modul selesai dipelajari</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <ClipboardList className="h-4 w-4 text-amber-600" />
            Tugas & Projek P5
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {allTasks.length - pendingTasks.length} / {allTasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pendingTasks.length} belum dikumpulkan
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Wallet className="h-4 w-4 text-teal-700" />
            Jalur Pembiayaan
          </p>
          <p className="mt-2 font-display text-lg font-extrabold text-teal-700">
            {student.fundingType === "BOP_GRATIS"
              ? "Gratis (Subsidi BOP)"
              : "Mandiri / Pekerja"}
          </p>
          <p className="mt-1 text-xs text-slate-500">Status: {student.status}</p>
        </div>
      </section>

      {/* Tugas & Projek P5 Mendekati Tenggat */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
            <ClipboardList className="h-5 w-5 text-amber-600" />
            Tugas & Projek P5 Semester Ini
          </h2>
          <Link
            href="/siswa/projek"
            className="text-xs font-semibold text-navy-900 hover:underline"
          >
            Lihat & Kumpulkan →
          </Link>
        </div>

        {allTasks.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            Belum ada tugas atau projek P5 aktif di rombel Anda.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {allTasks.slice(0, 3).map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        task.type === "PROJEK_P5"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-navy-50 text-navy-900"
                      }`}
                    >
                      {task.type === "PROJEK_P5" ? "Projek P5" : "Tugas Mapel"}
                    </span>
                    <span className="font-semibold text-slate-600">
                      {task.subjectName}
                    </span>
                    <span className="text-slate-500">
                      Tenggat: {formatDateId(task.dueAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {task.title}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {task.submission ? (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        task.submission.score !== null
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-teal-100 text-teal-800"
                      }`}
                    >
                      {task.submission.score !== null
                        ? `Nilai: ${task.submission.score}/${task.maxScore}`
                        : "Terkumpul • Menunggu Nilai"}
                    </span>
                  ) : (
                    <Link
                      href={`/siswa/kelas/${task.teachingAssignmentId}#tugas`}
                      className="inline-flex min-h-9 items-center rounded-xl bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800"
                    >
                      Kumpul Tugas
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ringkasan Mata Pelajaran */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Mata Pelajaran & Kelas Saya
          </h2>
          <Link
            href="/siswa/kelas"
            className="text-xs font-semibold text-navy-900 hover:underline"
          >
            Semua Kelas →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {teachingList.map((ta) => {
            const doneCount = ta.modules.filter((m) =>
              completedModuleIds.has(m.id),
            ).length;
            return (
              <Link
                key={ta.id}
                href={`/siswa/kelas/${ta.id}`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-navy-900/50"
              >
                <div className="flex items-center justify-between gap-2">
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
                  <span className="font-mono text-xs font-semibold text-teal-700">
                    Target {ta.subject.targetSkk} SKK
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900 group-hover:text-navy-900">
                  {ta.subject.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Tutor: {ta.tutor.user.name}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span>
                    Modul: <strong>{doneCount}</strong>/{ta.modules.length}
                  </span>
                  <span>Tugas: {ta.assignments.length}</span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5 text-teal-700" />
                    {ta._count.forumPosts} Diskusi
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Jadwal Sesi Blended */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
          <CalendarClock className="h-5 w-5 text-navy-900" />
          Jadwal Tatap Muka & Tutorial Daring
        </h2>
        {upcomingSessions.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">Belum ada sesi terjadwal.</p>
        ) : (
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
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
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
        )}
      </section>

      {/* Tagihan SPP / BOP */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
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
    </div>
  );
}
