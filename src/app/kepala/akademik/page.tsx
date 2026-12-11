import { AlertTriangle, CheckCircle2, UserCheck, Layers } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { calculateTotalSkk, type LearningMode } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function KepalaAkademikPage() {
  const [tutors, classrooms] = await Promise.all([
    prisma.tutorProfile.findMany({
      include: {
        user: true,
        teachingSubjects: {
          include: {
            subject: true,
            classroom: {
              include: {
                _count: {
                  select: { enrollments: { where: { status: "AKTIF" } } },
                },
              },
            },
            modules: { where: { isPublished: true }, select: { id: true } },
            sessions: { select: { id: true } },
            assignments: {
              include: {
                submissions: { select: { score: true } },
              },
            },
            subjectGrades: { select: { id: true } },
          },
        },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.classroom.findMany({
      include: {
        program: true,
        waliTutor: { include: { user: true } },
        teachingAssignments: {
          include: {
            subject: true,
            modules: { where: { isPublished: true } },
            sessions: true,
            assignments: { select: { id: true } },
            subjectGrades: true,
          },
        },
        enrollments: {
          where: { status: "AKTIF" },
          include: {
            student: {
              include: {
                user: true,
                progress: true,
                attendances: { include: { session: true } },
                submissions: { select: { assignmentId: true } },
              },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const atRiskStudents: Array<{
    name: string;
    nisn: string;
    classroomName: string;
    skkPct: number;
    missingTasks: number;
  }> = [];

  const classroomSummaries = classrooms.map((c) => {
    const targetSkk = c.teachingAssignments.reduce(
      (s, ta) => s + ta.subject.targetSkk,
      0,
    );
    const modMap = new Map(
      c.teachingAssignments
        .flatMap((ta) => ta.modules)
        .map((m) => [m.id, m.estimatedJp]),
    );
    const sessIds = new Set(
      c.teachingAssignments.flatMap((ta) => ta.sessions).map((s) => s.id),
    );
    const allClassTaskIds = c.teachingAssignments.flatMap((ta) =>
      ta.assignments.map((a) => a.id),
    );

    let pctSum = 0;
    for (const enr of c.enrollments) {
      const st = enr.student;
      const achieved = calculateTotalSkk([
        ...st.progress
          .filter((p) => modMap.has(p.moduleId))
          .map((p) => ({
            mode: "MANDIRI" as const,
            jp: modMap.get(p.moduleId) ?? 3,
          })),
        ...st.attendances
          .filter((a) => a.status === "HADIR" && sessIds.has(a.sessionId))
          .map((a) => ({
            mode: a.session.mode as LearningMode,
            jp: a.session.durationJp,
          })),
      ]);
      const pct =
        targetSkk > 0 ? Math.min(100, Math.round((achieved / targetSkk) * 100)) : 0;
      pctSum += pct;

      const subSet = new Set(st.submissions.map((s) => s.assignmentId));
      const missingTasks = allClassTaskIds.filter((id) => !subSet.has(id)).length;
      if (pct < 50 || missingTasks >= 2) {
        atRiskStudents.push({
          name: st.user.name,
          nisn: st.nisn,
          classroomName: c.name,
          skkPct: pct,
          missingTasks,
        });
      }
    }

    const allGrades = c.teachingAssignments.flatMap((ta) => ta.subjectGrades);
    const avgGrade =
      allGrades.length > 0
        ? Math.round(
            (allGrades.reduce((s, g) => s + g.finalScore, 0) /
              allGrades.length) *
              10,
          ) / 10
        : null;

    return {
      id: c.id,
      name: c.name,
      waliName: c.waliTutor?.user.name ?? "-",
      studentCount: c.enrollments.length,
      avgSkkPct:
        c.enrollments.length > 0
          ? Math.round(pctSum / c.enrollments.length)
          : 0,
      avgGrade,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Supervisi Akademik Kepala PKBM
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Monitoring Kinerja Tutor, Rombel & Progres SKK
        </h1>
      </div>

      {/* Kinerja Pengajaran per Tutor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
          <UserCheck className="h-4 w-4 text-navy-900" />
          Kelengkapan Modul & Penilaian per Tutor
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Nama Tutor</th>
                <th className="py-2 pr-4">NUPTK</th>
                <th className="py-2 pr-4">Kelas Ampuan</th>
                <th className="py-2 pr-4">Modul Terbit</th>
                <th className="py-2 pr-4">Sesi Blended</th>
                <th className="py-2">Input Nilai E-Rapor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tutors.map((t) => {
                const modCount = t.teachingSubjects.reduce(
                  (s, ta) => s + ta.modules.length,
                  0,
                );
                const sessCount = t.teachingSubjects.reduce(
                  (s, ta) => s + ta.sessions.length,
                  0,
                );
                const expectedGrades = t.teachingSubjects.reduce(
                  (s, ta) => s + ta.classroom._count.enrollments,
                  0,
                );
                const enteredGrades = t.teachingSubjects.reduce(
                  (s, ta) => s + ta.subjectGrades.length,
                  0,
                );
                return (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {t.user.name}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{t.nuptk ?? "-"}</td>
                    <td className="py-2.5 pr-4">
                      {t.teachingSubjects.length} Kelas
                    </td>
                    <td className="py-2.5 pr-4">{modCount} Modul</td>
                    <td className="py-2.5 pr-4">{sessCount} Sesi</td>
                    <td className="py-2.5 font-semibold text-teal-700">
                      {enteredGrades} / {expectedGrades} Nilai
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Capaian per Rombel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
          <Layers className="h-4 w-4 text-teal-700" />
          Rata-rata Capaian SKK & Nilai per Rombel
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {classroomSummaries.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <p className="font-display text-sm font-bold text-slate-900">
                {c.name}
              </p>
              <p className="text-xs text-slate-500">
                Wali: {c.waliName} • {c.studentCount} Warga Belajar
              </p>
              <div className="mt-3 flex items-center justify-between text-xs font-semibold">
                <span className="text-teal-700">
                  Rata-rata SKK: {c.avgSkkPct}%
                </span>
                <span className="font-mono text-navy-900">
                  Rata-rata Nilai: {c.avgGrade ?? "-"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Deteksi Dini Warga Belajar Berisiko Tertinggal */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-base font-bold text-slate-900">
          Pemantauan Warga Belajar Berisiko Tertinggal (SKK &lt; 50% / Tugas Menumpuk)
        </h2>
        {atRiskStudents.length === 0 ? (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Seluruh warga belajar berada
            pada jalur progres SKK yang sehat.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {atRiskStudents.map((s) => (
              <div
                key={s.nisn}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs"
              >
                <span className="font-semibold text-slate-900">
                  {s.name} ({s.nisn}) — {s.classroomName}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" /> SKK {s.skkPct}% •{" "}
                  {s.missingTasks} Tugas Belum Kumpul
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
