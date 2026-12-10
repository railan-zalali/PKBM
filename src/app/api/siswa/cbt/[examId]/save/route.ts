import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { computeRemainingSeconds, evaluateExamAttempt } from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

const savePayloadSchema = z.object({
  items: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.unknown().optional(),
        isDoubtful: z.boolean().optional(),
      }),
    )
    .max(200),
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

  if (attempt.status !== "IN_PROGRESS") {
    return NextResponse.json(
      { error: "Ujian sudah dikumpulkan.", alreadyFinished: true },
      { status: 400 },
    );
  }

  // Allow 15-second network grace buffer
  const remainingWithGrace = computeRemainingSeconds({
    startedAt: attempt.startedAt,
    durationMinutes: attempt.exam.durationMinutes,
    extraMinutes: attempt.extraMinutes,
    examEndAt: attempt.exam.endAt,
    now: new Date(Date.now() - 15_000),
  });

  if (remainingWithGrace <= 0) {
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
          submittedAt: new Date(),
          status: totals.status,
          autoScore: totals.autoScore,
          manualScore: totals.manualScore,
          maxTotalPoints: totals.maxTotalPoints,
          finalScore: totals.finalScore,
        },
      }),
    ]);

    return NextResponse.json(
      {
        error:
          "Waktu pengerjaan telah habis. Ujian telah dikumpulkan secara otomatis.",
        expired: true,
      },
      { status: 400 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data jawaban tidak valid." },
      { status: 400 },
    );
  }

  const parsed = savePayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data jawaban tidak sesuai skema." },
      { status: 400 },
    );
  }

  const validQuestionIds = new Set(
    attempt.exam.questions.map((eq) => eq.questionId),
  );
  for (const item of parsed.data.items) {
    if (!validQuestionIds.has(item.questionId)) {
      return NextResponse.json(
        { error: "Terdapat soal yang tidak terdaftar dalam ujian ini." },
        { status: 400 },
      );
    }
  }

  if (parsed.data.items.length > 0) {
    await prisma.$transaction(
      parsed.data.items.map((item) => {
        const hasAnswerKey = Object.prototype.hasOwnProperty.call(
          item,
          "answer",
        );
        const answerJson = hasAnswerKey ? serializeAnswer(item.answer) : null;

        return prisma.examAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: item.questionId,
            },
          },
          update: {
            ...(hasAnswerKey ? { answerJson } : {}),
            ...(item.isDoubtful !== undefined
              ? { isDoubtful: item.isDoubtful }
              : {}),
          },
          create: {
            attemptId: attempt.id,
            questionId: item.questionId,
            answerJson,
            isDoubtful: item.isDoubtful ?? false,
          },
        });
      }),
    );
  }

  return NextResponse.json({
    ok: true,
    savedAt: new Date().toISOString(),
  });
}
