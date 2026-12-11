import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, BookOpen, ClipboardCheck, ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeAssignmentScoreTo100 } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function TutorKelasPage() {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
      waliClassrooms: {
        include: {
          enrollments: {
            where: { status: "AKTIF" },
            include: { student: { include: { user: true } } },
          },
        },
      },
      teachingSubjects: {
        include: {
          subject: true,
          modules: { where: { isPublished: true }, select: { id: true } },
          sessions: { select: { id: true } },
          assignments: {
            select: {
              id: true,
              maxScore: true,
              submissions: { select: { studentId: true, score: true } },
            },
          },
          classroom: {
            include: {
              enrollments: {
                where: { status: "AKTIF" },
                include: {
                  student: {
                    include: {
                      user: true,
                      progress: { select: { moduleId: true } },
                      attendances: {
                        where: { status: "HADIR" },
                        select: { sessionId: true },
                      },
                    },
                  },
                },
                orderBy: { student: { user: { name: "asc" } } },
              },
            },
          },
        },
      },
    },
  });

  if (!tutor) redirect("/masuk");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Monitoring Warga Belajar
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Kelas, Rombel Ampuan & Progres Belajar
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau penyelesaian modul mandiri, pengumpulan tugas/P5, dan kehadiran
          warga belajar di setiap kelas ampuan.
        </p>
      </div>

      {tutor.teachingSubjects.map((ta) => {
        const modIds = new Set(ta.modules.map((m) => m.id));
        const sessIds = new Set(ta.sessions.map((s) => s.id));

        return (
          <section
            key={ta.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-teal-700">
                  {ta.classroom.name}
                </span>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {ta.subject.name} (Target {ta.subject.targetSkk} SKK)
                </h2>
                <p className="text-xs text-slate-500">
                  {ta.modules.length} Modul Terbit • {ta.assignments.length} Tugas/P5 •{" "}
                  {ta.sessions.length} Sesi Blended
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/tutor/modul?kelas=${ta.id}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-navy-900 px-3 text-xs font-semibold text-navy-900 hover:bg-navy-50"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Kelola Modul
                </Link>
                <Link
                  href={`/tutor/tugas?kelas=${ta.id}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-navy-900 px-3 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Tugas & Nilai
                </Link>
              </div>
            </div>

            {ta.classroom.enrollments.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                Belum ada warga belajar aktif di rombel ini.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Warga Belajar</th>
                      <th className="py-2 pr-4">NISN</th>
                      <th className="py-2 pr-4">Modul Mandiri</th>
                      <th className="py-2 pr-4">Tugas / P5</th>
                      <th className="py-2 pr-4">Rata-rata Nilai</th>
                      <th className="py-2">Kehadiran Sesi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ta.classroom.enrollments.map((enr) => {
                      const st = enr.student;
                      const doneMods = st.progress.filter((p) =>
                        modIds.has(p.moduleId),
                      ).length;
                      const modPct =
                        ta.modules.length > 0
                          ? Math.round((doneMods / ta.modules.length) * 100)
                          : 0;

                      const studentSubs = ta.assignments.flatMap((a) =>
                        a.submissions
                          .filter((s) => s.studentId === st.id)
                          .map((s) => ({
                            score: s.score,
                            maxScore: a.maxScore,
                          })),
                      );
                      const gradedSubs = studentSubs.filter(
                        (s) => s.score !== null,
                      );
                      const avgScore =
                        gradedSubs.length > 0
                          ? Math.round(
                              gradedSubs.reduce(
                                (acc, s) =>
                                  acc +
                                  normalizeAssignmentScoreTo100(
                                    s.score,
                                    s.maxScore,
                                  ),
                                0,
                              ) / gradedSubs.length,
                            )
                          : null;

                      const attendedCount = st.attendances.filter((a) =>
                        sessIds.has(a.sessionId),
                      ).length;

                      return (
                        <tr key={enr.id}>
                          <td className="py-3 pr-4 font-semibold text-slate-900">
                            {st.user.name}
                          </td>
                          <td className="py-3 pr-4 font-mono text-slate-600">
                            {st.nisn}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full bg-teal-600"
                                  style={{ width: `${modPct}%` }}
                                />
                              </div>
                              <span className="font-semibold text-slate-700">
                                {doneMods}/{ta.modules.length} ({modPct}%)
                              </span>
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-medium text-slate-700">
                            {studentSubs.length}/{ta.assignments.length} Terkumpul
                          </td>
                          <td className="py-3 pr-4 font-mono font-bold text-navy-900">
                            {avgScore !== null ? avgScore : "-"}
                          </td>
                          <td className="py-3 text-slate-600">
                            {attendedCount}/{ta.sessions.length} Sesi
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      {tutor.waliClassrooms.length > 0 && (
        <section className="rounded-2xl border border-teal-200 bg-teal-50/60 p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-teal-950">
            <ShieldCheck className="h-5 w-5 text-teal-700" />
            Tugas Tambahan: Wali Rombel ({tutor.waliClassrooms.length} Rombel)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {tutor.waliClassrooms.map((rombel) => (
              <div
                key={rombel.id}
                className="rounded-xl border border-teal-200 bg-white p-4"
              >
                <p className="font-display text-sm font-bold text-slate-900">
                  {rombel.name}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                  <Users className="h-3.5 w-3.5 text-teal-700" />
                  {rombel.enrollments.length} Warga Belajar Aktif dalam perwalian Anda
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
