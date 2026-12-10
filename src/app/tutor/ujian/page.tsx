import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  safeParseJson,
  type ChoiceOption,
  type QuestionType,
} from "@/lib/cbt";
import { prisma } from "@/lib/prisma";
import {
  TutorCbtManager,
  type TutorExamItem,
  type TutorQuestionItem,
  type TutorSubjectOption,
  type TutorTeachingClassOption,
} from "@/components/TutorCbtManager";

export const dynamic = "force-dynamic";

function parseStudentAnswerText(
  type: string,
  answerJson: string | null,
): string {
  if (!answerJson) return "";
  if (type === "PG_KOMPLEKS") {
    const arr = safeParseJson<unknown>(answerJson, []);
    return Array.isArray(arr) ? arr.map(String).join(", ") : "";
  }
  const parsed = safeParseJson<unknown>(answerJson, answerJson);
  return typeof parsed === "string" ? parsed : String(parsed ?? "");
}

export default async function TutorUjianPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; examId?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const params = await searchParams;

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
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
        },
      },
    },
  });

  if (!tutor) redirect("/masuk");

  const subjectMap = new Map<string, TutorSubjectOption>();
  for (const ta of tutor.teachingSubjects) {
    if (!subjectMap.has(ta.subject.id)) {
      subjectMap.set(ta.subject.id, {
        id: ta.subject.id,
        code: ta.subject.code,
        name: ta.subject.name,
        phase: ta.subject.phase,
      });
    }
  }
  const subjects = Array.from(subjectMap.values());
  const subjectIds = subjects.map((s) => s.id);

  const teachingClasses: TutorTeachingClassOption[] =
    tutor.teachingSubjects.map((ta) => ({
      id: ta.id,
      subjectId: ta.subjectId,
      subjectName: ta.subject.name,
      subjectCode: ta.subject.code,
      classroomName: ta.classroom.name,
      studentCount: ta.classroom._count.enrollments,
    }));

  const [rawQuestions, rawExams] = await Promise.all([
    subjectIds.length > 0
      ? prisma.questionBankItem.findMany({
          where: { subjectId: { in: subjectIds } },
          orderBy: { createdAt: "desc" },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            _count: { select: { examQuestions: true } },
          },
        })
      : Promise.resolve([]),
    prisma.exam.findMany({
      where: {
        teachingAssignment: { tutorId: tutor.id },
      },
      orderBy: { startAt: "desc" },
      include: {
        teachingAssignment: {
          include: {
            subject: true,
            classroom: {
              include: {
                _count: {
                  select: { enrollments: { where: { status: "AKTIF" } } },
                },
              },
            },
          },
        },
        questions: {
          orderBy: { orderIndex: "asc" },
          include: { question: true },
        },
        attempts: {
          orderBy: { startedAt: "desc" },
          include: {
            student: { include: { user: true } },
            answers: { include: { question: true } },
          },
        },
      },
    }),
  ]);

  const questionItems: TutorQuestionItem[] = rawQuestions.map((q) => ({
    id: q.id,
    subjectId: q.subjectId,
    subjectName: q.subject.name,
    subjectCode: q.subject.code,
    type: q.type as QuestionType,
    difficulty: (q.difficulty as "MUDAH" | "SEDANG" | "SULIT") || "SEDANG",
    prompt: q.prompt,
    options: safeParseJson<ChoiceOption[]>(q.optionsJson, []),
    correctAnswer: safeParseJson<string | string[]>(
      q.correctAnswerJson,
      q.correctAnswerJson,
    ),
    points: q.points,
    explanation: q.explanation,
    usedInExamCount: q._count.examQuestions,
  }));

  const examItems: TutorExamItem[] = rawExams.map((ex) => {
    const totalPoints = ex.questions.reduce(
      (sum, eq) => sum + eq.question.points,
      0,
    );
    const essayQuestions = ex.questions
      .filter((eq) => eq.question.type === "ESAI")
      .map((eq) => ({
        id: eq.question.id,
        orderIndex: eq.orderIndex,
        prompt: eq.question.prompt,
        points: eq.question.points,
        rubric: String(
          safeParseJson<string>(
            eq.question.correctAnswerJson,
            eq.question.correctAnswerJson,
          ),
        ),
      }));

    return {
      id: ex.id,
      teachingAssignmentId: ex.teachingAssignmentId,
      subjectId: ex.teachingAssignment.subjectId,
      subjectName: ex.teachingAssignment.subject.name,
      classroomName: ex.teachingAssignment.classroom.name,
      studentCount: ex.teachingAssignment.classroom._count.enrollments,
      category: ex.category,
      title: ex.title,
      description: ex.description,
      durationMinutes: ex.durationMinutes,
      startAtIso: ex.startAt.toISOString(),
      endAtIso: ex.endAt.toISOString(),
      accessToken: ex.accessToken,
      shuffleQuestions: ex.shuffleQuestions,
      shuffleOptions: ex.shuffleOptions,
      maxTabSwitches: ex.maxTabSwitches,
      showScore: ex.showScore,
      isPublished: ex.isPublished,
      questionIds: ex.questions.map((eq) => eq.questionId),
      totalPoints,
      essayQuestions,
      attempts: ex.attempts.map((att) => ({
        id: att.id,
        studentName: att.student.user.name,
        studentNisn: att.student.nisn,
        status: att.status,
        startedAtIso: att.startedAt.toISOString(),
        submittedAtIso: att.submittedAt ? att.submittedAt.toISOString() : null,
        extraMinutes: att.extraMinutes,
        tabSwitchCount: att.tabSwitchCount,
        violationTimestamps: safeParseJson<string[]>(
          att.violationLogJson,
          [],
        ),
        autoScore: att.autoScore,
        manualScore: att.manualScore,
        maxTotalPoints: att.maxTotalPoints,
        finalScore: att.finalScore,
        answers: att.answers.map((ans) => ({
          questionId: ans.questionId,
          questionType: ans.question.type,
          answerText: parseStudentAnswerText(
            ans.question.type,
            ans.answerJson,
          ),
          isDoubtful: ans.isDoubtful,
          isCorrect: ans.isCorrect,
          earnedPoints: ans.earnedPoints,
          tutorFeedback: ans.tutorFeedback,
        })),
      })),
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Evaluasi Berbasis Komputer • Standar AKM & UPK Kesetaraan
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Bank Soal AKM & Manajemen Ruang CBT
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola 4 tipe butir soal AKM, atur jadwal & token ruang ujian CBT,
          pantau sesi pengerjaan Warga Belajar secara langsung, serta koreksi
          jawaban esai.
        </p>
      </div>

      <TutorCbtManager
        subjects={subjects}
        teachingClasses={teachingClasses}
        questions={questionItems}
        exams={examItems}
        initialTab={params.tab}
        initialExamId={params.examId}
      />
    </div>
  );
}
