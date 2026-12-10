import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { evaluateExamAttempt } from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

const submitPayloadSchema = z.object({
  items: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.unknown().optional(),
        isDoubtful: z.boolean().optional(),
      }),
    )
    .max(200)
    .optional(),
});

function serializeAnswer(answer: unknown): string | null {
  if (answer === undefined || answer === null || answer === "") return null;
  if (Array.isArray(answer) && answer.length === 0) return null;
  if (typeof answer === "string" && answer.trim() === "") return null;
  return JSON.stringify(answer);
}

export async function POST(
  request: Request,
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

  if (attempt.status === "SUBMITTED" || attempt.status === "GRADED") {
    return NextResponse.json({
      ok: true,
      alreadySubmitted: true,
      status: attempt.status,
      finalScore: attempt.exam.showScore ? attempt.finalScore : null,
    });
  }

  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {
    // Empty body is allowed
  }

  const parsed = submitPayloadSchema.safeParse(rawBody ?? {});
  const incomingItems = parsed.success ? (parsed.data.items ?? []) : [];

  const validQuestionIds = new Set(
    attempt.exam.questions.map((eq) => eq.questionId),
  );

  const mergedAnswers = new Map<
    string,
    {
      answerJson: string | null;
      isDoubtful: boolean;
      earnedPoints: number | null;
    }
  >();

  for (const existingAns of attempt.answers) {
    mergedAnswers.set(existingAns.questionId, {
      answerJson: existingAns.answerJson,
      isDoubtful: existingAns.isDoubtful,
      earnedPoints: existingAns.earnedPoints,
    });
  }

  for (const item of incomingItems) {
    if (!validQuestionIds.has(item.questionId)) continue;
    const prev = mergedAnswers.get(item.questionId);
    const hasAnswerKey = Object.prototype.hasOwnProperty.call(item, "answer");
    mergedAnswers.set(item.questionId, {
      answerJson: hasAnswerKey
        ? serializeAnswer(item.answer)
        : (prev?.answerJson ?? null),
      isDoubtful:
        item.isDoubtful !== undefined
          ? item.isDoubtful
          : (prev?.isDoubtful ?? false),
      earnedPoints: prev?.earnedPoints ?? null,
    });
  }

  const gradableQuestions = attempt.exam.questions.map((eq) => eq.question);
  const totals = evaluateExamAttempt(gradableQuestions, mergedAnswers);

  await prisma.$transaction([
    ...totals.gradedAnswers.map((ga) => {
      const ans = mergedAnswers.get(ga.questionId);
      return prisma.examAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: attempt.id,
            questionId: ga.questionId,
          },
        },
        update: {
          answerJson: ans?.answerJson ?? null,
          isDoubtful: ans?.isDoubtful ?? false,
          isCorrect: ga.isCorrect,
          earnedPoints: ga.earnedPoints,
        },
        create: {
          attemptId: attempt.id,
          questionId: ga.questionId,
          answerJson: ans?.answerJson ?? null,
          isDoubtful: ans?.isDoubtful ?? false,
          isCorrect: ga.isCorrect,
          earnedPoints: ga.earnedPoints,
        },
      });
    }),
    prisma.examAttempt.update({
      where: { id: attempt.id },
      data: {
        submittedAt: new Date(),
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
    status: totals.status,
    finalScore: attempt.exam.showScore ? totals.finalScore : null,
  });
}
