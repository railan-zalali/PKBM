import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  MessageSquare,
  ArrowRight,
  Award,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jpToSkk, pickActiveEnrollment } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function SiswaKelasListPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      progress: { select: { moduleId: true } },
      submissions: { select: { assignmentId: true } },
      enrollments: {
        where: { status: "AKTIF" },
        include: {
          classroom: {
            include: {
              academicYear: true,
              teachingAssignments: {
                include: {
                  subject: true,
                  tutor: { include: { user: true } },
                  modules: {
                    where: { isPublished: true },
                    orderBy: { orderIndex: "asc" },
                  },
                  assignments: { select: { id: true } },
                  _count: { select: { forumPosts: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!student) redirect("/masuk");

  const classroom = pickActiveEnrollment(student.enrollments)?.classroom;
  const completedModIds = new Set(student.progress.map((p) => p.moduleId));
  const submittedTaskIds = new Set(student.submissions.map((s) => s.assignmentId));
  const teachingAssignments = classroom?.teachingAssignments ?? [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          {classroom
            ? `${classroom.name} • Semester ${classroom.academicYear.semester} ${classroom.academicYear.name}`
            : "Belum Masuk Rombel"}
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Kelas & Modul Belajar Saya
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pilih mata pelajaran untuk mempelajari modul teks/PDF/video, menandai
          progres SKK Mandiri, mengumpulkan tugas, atau berdiskusi dengan tutor.
        </p>
      </div>

      {teachingAssignments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Belum ada mata pelajaran aktif di rombel Anda.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {teachingAssignments.map((ta) => {
            const doneModules = ta.modules.filter((m) =>
              completedModIds.has(m.id),
            );
            const pct =
              ta.modules.length > 0
                ? Math.round((doneModules.length / ta.modules.length) * 100)
                : 0;
            const earnedMandiriSkk =
              Math.round(
                doneModules.reduce(
                  (sum, m) => sum + jpToSkk("MANDIRI", m.estimatedJp),
                  0,
                ) * 100,
              ) / 100;
            const pendingTasks = ta.assignments.filter(
              (a) => !submittedTaskIds.has(a.id),
            ).length;

            return (
              <div
                key={ta.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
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
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-teal-700">
                      <Award className="h-3.5 w-3.5" />
                      {earnedMandiriSkk} / {ta.subject.targetSkk} SKK
                    </span>
                  </div>

                  <h2 className="mt-2 font-display text-lg font-bold text-slate-900">
                    {ta.subject.name}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    Tutor: {ta.tutor.user.name}
                  </p>
                  <p className="mt-2 text-xs text-slate-600">
                    {ta.subject.description}
                  </p>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-semibold text-slate-700">
                      <span>Progres Modul Mandiri</span>
                      <span>
                        {doneModules.length}/{ta.modules.length} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-teal-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-navy-900" />
                      {ta.modules.length} Modul
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ClipboardList className="h-3.5 w-3.5 text-amber-600" />
                      {pendingTasks > 0
                        ? `${pendingTasks} Tugas Aktif`
                        : `${ta.assignments.length} Tugas`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5 text-teal-700" />
                      {ta._count.forumPosts}
                    </span>
                  </div>

                  <Link
                    href={`/siswa/kelas/${ta.id}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-xs font-semibold text-white hover:bg-navy-800"
                  >
                    Masuk Kelas <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
