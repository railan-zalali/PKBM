import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  Users,
  CalendarClock,
  ClipboardCheck,
  ArrowRight,
  MessageSquare,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function TutorDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
      user: true,
      waliClassrooms: { include: { _count: { select: { enrollments: true } } } },
      teachingSubjects: {
        include: {
          subject: true,
          classroom: { include: { _count: { select: { enrollments: true } } } },
          modules: { orderBy: { orderIndex: "asc" } },
          sessions: { orderBy: { scheduledAt: "asc" } },
          assignments: {
            include: {
              submissions: {
                where: { score: null },
                include: { student: { include: { user: true } } },
              },
            },
          },
          _count: { select: { forumPosts: true } },
        },
      },
    },
  });

  if (!tutor) redirect("/masuk");

  const totalModules = tutor.teachingSubjects.reduce(
    (sum, ta) => sum + ta.modules.length,
    0,
  );
  const ungradedSubmissions = tutor.teachingSubjects.flatMap((ta) =>
    ta.assignments.flatMap((asg) =>
      asg.submissions.map((sub) => ({
        ...sub,
        assignmentTitle: asg.title,
        subjectName: ta.subject.name,
        classroomName: ta.classroom.name,
      })),
    ),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Fasilitator Pendidikan Kesetaraan
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Dashboard Tutor & Wali Rombel
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/tutor/modul"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Kelola Modul & Forum <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/tutor/tugas"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Quick Grader ({ungradedSubmissions.length})
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <BookOpen className="h-4 w-4 text-navy-900" />
            Kelas Mapel Ampuan
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-navy-900">
            {tutor.teachingSubjects.length} Kelas
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <CalendarClock className="h-4 w-4 text-teal-700" />
            Total Modul Belajar
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {totalModules} Modul
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <ClipboardCheck className="h-4 w-4 text-amber-600" />
            Menunggu Penilaian
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-amber-600">
            {ungradedSubmissions.length} Kiriman
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Users className="h-4 w-4 text-teal-700" />
            Rombel Perwalian
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {tutor.waliClassrooms.length} Rombel
          </p>
        </div>
      </section>

      {/* Antrean Quick Grader */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Tugas & Projek P5 Menunggu Koreksi
          </h2>
          <Link
            href="/tutor/tugas"
            className="text-xs font-semibold text-navy-900 hover:underline"
          >
            Buka Quick Grader →
          </Link>
        </div>
        {ungradedSubmissions.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            Semua tugas warga belajar sudah dinilai.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {ungradedSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {sub.student.user.name}{" "}
                    <span className="font-normal text-slate-500">
                      — {sub.assignmentTitle}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600">
                    {sub.classroomName} • {sub.subjectName} • Dikirim{" "}
                    {formatDateId(sub.submittedAt)}
                  </p>
                </div>
                <Link
                  href="/tutor/tugas"
                  className="inline-flex min-h-9 items-center rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Nilai Sekarang
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Kelas Ampuan Ringkas */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Rombel & Mata Pelajaran Ampuan
          </h2>
          <Link
            href="/tutor/kelas"
            className="text-xs font-semibold text-navy-900 hover:underline"
          >
            Lihat Progres Warga Belajar →
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {tutor.teachingSubjects.map((ta) => (
            <div
              key={ta.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <p className="text-xs font-bold text-teal-700">
                {ta.classroom.name}
              </p>
              <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                {ta.subject.name}
              </h3>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>{ta.classroom._count.enrollments} Warga Belajar</span>
                <span>• {ta.modules.length} Modul</span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5 text-teal-700" />
                  {ta._count.forumPosts} Diskusi
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Jadwal Sesi Blended */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Jadwal Sesi Blended & Kode Presensi SKK
        </h2>
        <div className="mt-4 space-y-3">
          {tutor.teachingSubjects.flatMap((ta) =>
            ta.sessions.map((sess) => (
              <div
                key={sess.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{sess.title}</p>
                  <p className="text-xs text-slate-500">
                    {ta.subject.name} • {sess.mode.replace("_", " ")} (
                    {sess.durationJp} JP) • {formatDateId(sess.scheduledAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-navy-50 px-3 py-2 text-right">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Kode Presensi
                  </p>
                  <p className="font-mono text-sm font-bold text-navy-900">
                    {sess.attendanceCode ?? "MANUAL"}
                  </p>
                </div>
              </div>
            )),
          )}
        </div>
      </section>
    </div>
  );
}
