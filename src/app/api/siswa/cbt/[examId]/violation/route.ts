import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { evaluateExamAttempt, safeParseJson } from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ examId: string }> },
) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { examId } = await params;

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    select: { id: true },
  });
  if (!student) {
    return NextResponse.json(
      { error: "Profil warga belajar tidak ditemukan." },
      { status: 404 },
    );
  }

  const attempt = await prisma.examAttempt.findUnique({
    where: {
      examId_studentId: {
        examId,
        studentId: student.id,
      },
    },
    include: {
      exam: {
        include: {
          questions: {
            include: { question: true },
          },
          teachingAssignment: {
            select: {
              classroom: {
                select: {
                  enrollments: {
                    where: { studentId: student.id, status: "AKTIF" },
                    select: { id: true },
                  },
                },
              },
            },
          },
        },
      },
      answers: true,
    },
  });

  if (
    !attempt ||
    !attempt.exam.isPublished ||
    attempt.exam.teachingAssignment.classroom.enrollments.length === 0
  ) {
    return NextResponse.json(
      { error: "Sesi ujian tidak ditemukan." },
      { status: 404 },
    );
  }

  if (attempt.status !== "IN_PROGRESS") {
    return NextResponse.json({
      ok: true,
      tabSwitchCount: attempt.tabSwitchCount,
      maxTabSwitches: attempt.exam.maxTabSwitches,
      autoSubmitted: true,
    });
  }

  const newCount = attempt.tabSwitchCount + 1;
  const now = new Date();
  const prevLog = safeParseJson<string[]>(attempt.violationLogJson, []);
  const nextLog = [...(Array.isArray(prevLog) ? prevLog : []), now.toISOString()];
  const violationLogJson = JSON.stringify(nextLog);

  const maxTabSwitches = attempt.exam.maxTabSwitches;
  if (maxTabSwitches > 0 && newCount >= maxTabSwitches) {
    const gradableQuestions = attempt.exam.questions.map((eq) => eq.question);
    const answersMap = new Map(
      attempt.answers.map((a) => [
        a.questionId,
        { answerJson: a.answerJson, earnedPoints: a.earnedPoints },
      ]),
    );
    const totals = evaluateExamAttempt(gradableQuestions, answersMap);

    await prisma.$transaction([
      ...totals.gradedAnswers.map((ga) =>
        prisma.examAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: ga.questionId,
            },
          },
          update: {
            isCorrect: ga.isCorrect,
            earnedPoints: ga.earnedPoints,
          },
          create: {
            attemptId: attempt.id,
            questionId: ga.questionId,
            answerJson: null,
            isCorrect: ga.isCorrect,
            earnedPoints: ga.earnedPoints,
          },
        }),
      ),
      prisma.examAttempt.update({
        where: { id: attempt.id },
        data: {
          tabSwitchCount: newCount,
          violationLogJson,
          submittedAt: now,
          status: totals.status,
          autoScore: totals.autoScore,
          manualScore: totals.manualScore,
          maxTotalPoints: totals.maxTotalPoints,
          finalScore: totals.finalScore,
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      tabSwitchCount: newCount,
      maxTabSwitches,
      autoSubmitted: true,
    });
  }

  await prisma.examAttempt.update({
    where: { id: attempt.id },
    data: {
      tabSwitchCount: newCount,
      violationLogJson,
    },
  });

  return NextResponse.json({
    ok: true,
    tabSwitchCount: newCount,
    maxTabSwitches,
    autoSubmitted: false,
  });
}
