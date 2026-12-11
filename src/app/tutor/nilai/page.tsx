import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateTotalSkk,
  normalizeAssignmentScoreTo100,
  type LearningMode,
} from "@/lib/skk";
import {
  TutorNilaiManager,
  type TutorGradeClassData,
} from "@/components/TutorNilaiManager";

export const dynamic = "force-dynamic";

export default async function TutorNilaiPage() {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
      teachingSubjects: {
        include: {
          subject: true,
          modules: { where: { isPublished: true } },
          sessions: true,
          assignments: { include: { submissions: true } },
          exams: { include: { attempts: true } },
          subjectGrades: true,
          classroom: {
            include: {
              enrollments: {
                where: { status: "AKTIF" },
                include: {
                  student: {
                    include: {
                      user: true,
                      progress: true,
                      attendances: { include: { session: true } },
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

  const classes: TutorGradeClassData[] = tutor.teachingSubjects.map((ta) => {
    const modMap = new Map(ta.modules.map((m) => [m.id, m]));
    const sessIds = new Set(ta.sessions.map((s) => s.id));
    const firstGrade = ta.subjectGrades[0];

    return {
      id: ta.id,
      classroomName: ta.classroom.name,
      subjectName: ta.subject.name,
      targetSkk: ta.subject.targetSkk,
      defaultAssignmentWeight: firstGrade?.assignmentWeight ?? 40,
      defaultExamWeight: firstGrade?.examWeight ?? 60,
      students: ta.classroom.enrollments.map((enr) => {
        const st = enr.student;
        const saved = ta.subjectGrades.find((g) => g.studentId === st.id);

        // Compute SKK earned in this subject
        const acts: Array<{ mode: LearningMode; jp: number }> = [];
        for (const p of st.progress) {
          const m = modMap.get(p.moduleId);
          if (m) acts.push({ mode: "MANDIRI", jp: m.estimatedJp });
        }
        for (const att of st.attendances) {
          if (att.status === "HADIR" && sessIds.has(att.sessionId)) {
            acts.push({
              mode: att.session.mode as LearningMode,
              jp: att.session.durationJp,
            });
          }
        }
        const achievedSkk = calculateTotalSkk(acts);

        // Compute average assignment score normalized to 0-100 scale regardless of maxScore
        const normalizedSubs = ta.assignments.flatMap((a) =>
          a.submissions
            .filter((s) => s.studentId === st.id && s.score !== null)
            .map((s) => normalizeAssignmentScoreTo100(s.score, a.maxScore)),
        );
        const autoAsg =
          normalizedSubs.length > 0
            ? Math.round(
                (normalizedSubs.reduce((acc, val) => acc + val, 0) /
                  normalizedSubs.length) *
                  10,
              ) / 10
            : 0;

        // Compute average graded CBT exam score
        const atts = ta.exams
          .flatMap((e) => e.attempts)
          .filter((a) => a.studentId === st.id && a.finalScore !== null);
        const autoExam =
          atts.length > 0
            ? Math.round(
                (atts.reduce((acc, a) => acc + (a.finalScore ?? 0), 0) /
                  atts.length) *
                  10,
              ) / 10
            : 0;

        return {
          studentId: st.id,
          studentName: st.user.name,
          nisn: st.nisn,
          achievedSkk,
          autoAssignmentAvg: autoAsg,
          autoExamAvg: autoExam,
          savedAssignmentScore: saved?.assignmentScore ?? autoAsg,
          savedExamScore: saved?.examScore ?? autoExam,
          savedCompetencyNote: saved?.competencyNote ?? "",
          hasSavedGrade: Boolean(saved),
        };
      }),
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Penilaian Akhir Semester
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Rekap Nilai Akhir, SKK & Capaian Kompetensi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Konfigurasi bobot Tugas/P5 dan Ujian CBT, tarik nilai otomatis, dan
          susun deskripsi capaian kompetensi E-Rapor.
        </p>
      </div>

      <TutorNilaiManager classes={classes} />
    </div>
  );
}
