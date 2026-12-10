import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { evaluateExamAttempt } from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

const gradeEssaysActionSchema = z.object({
  action: z.literal("gradeEssays"),
  grades: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        earnedPoints: z.coerce.number().min(0, "Nilai esai tidak boleh negatif."),
        tutorFeedback: z.string().trim().optional().nullable(),
      }),
    )
    .min(1, "Minimal 1 butir esai harus dinilai."),
});

const extendTimeActionSchema = z.object({
  action: z.literal("extendTime"),
  addMinutes: z.coerce
    .number()
    .int()
    .min(1, "Tambahan waktu minimal 1 menit.")
    .max(120, "Tambahan waktu maksimal 120 menit.")
    .default(15),
  reopen: z.boolean().optional().default(false),
});

const resetAttemptActionSchema = z.object({
  action: z.literal("resetAttempt"),
});

const patchAttemptSchema = z.discriminatedUnion("action", [
  gradeEssaysActionSchema,
  extendTimeActionSchema,
  resetAttemptActionSchema,
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { attemptId } = await context.params;

  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: {
        include: {
          teachingAssignment: {
            select: {
              id: true,
              tutor: { select: { userId: true } },
            },
          },
          questions: {
            orderBy: { orderIndex: "asc" },
            include: { question: true },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json(
      { error: "Sesi pengerjaan ujian tidak ditemukan." },
      { status: 404 },
    );
  }

  if (
    session.role === "TUTOR" &&
    attempt.exam.teachingAssignment.tutor.userId !== session.userId
  ) {
    return NextResponse.json(
      { error: "Anda tidak memiliki wewenang pada sesi ujian ini." },
      { status: 403 },
    );
  }

  try {
    const raw = (await request.json()) as unknown;
    const parsed = patchAttemptSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Permintaan aksi tidak valid.",
        },
        { status: 400 },
      );
    }

    if (parsed.data.action === "resetAttempt") {
      await prisma.examAttempt.delete({ where: { id: attempt.id } });
      return NextResponse.json({ ok: true, action: "resetAttempt" });
    }

    if (parsed.data.action === "extendTime") {
      const shouldReopen =
        parsed.data.reopen && attempt.status !== "IN_PROGRESS";

      const updatedAttempt = await prisma.examAttempt.update({
        where: { id: attempt.id },
        data: {
          extraMinutes: { increment: parsed.data.addMinutes },
          ...(shouldReopen
            ? {
                status: "IN_PROGRESS",
                submittedAt: null,
              }
            : {}),
        },
      });

      return NextResponse.json({
        ok: true,
        action: "extendTime",
        attempt: updatedAttempt,
      });
    }

    // action === "gradeEssays"
    if (attempt.status === "IN_PROGRESS") {
      return NextResponse.json(
        {
          error:
            "Warga Belajar masih mengerjakan ujian. Tunggu hingga sesi dikumpulkan sebelum menilai esai.",
        },
        { status: 400 },
      );
    }

    const gradesInput = parsed.data.grades;
    const examQuestionMap = new Map(
      attempt.exam.questions.map((eq) => [eq.question.id, eq.question]),
    );

    for (const g of gradesInput) {
      const q = examQuestionMap.get(g.questionId);
      if (!q || q.type !== "ESAI") {
        return NextResponse.json(
          {
            error: "Terdapat butir soal yang bukan tipe Esai pada ujian ini.",
          },
          { status: 400 },
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      for (const g of gradesInput) {
        const q = examQuestionMap.get(g.questionId)!;
        const clampedPoints =
          Math.round(
            Math.max(0, Math.min(q.points, g.earnedPoints)) * 100,
          ) / 100;
        const feedback = g.tutorFeedback?.trim() || null;

        await tx.examAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: q.id,
            },
          },
          update: {
            earnedPoints: clampedPoints,
            isCorrect: clampedPoints > 0,
            tutorFeedback: feedback,
          },
          create: {
            attemptId: attempt.id,
            questionId: q.id,
            answerJson: null,
            earnedPoints: clampedPoints,
            isCorrect: clampedPoints > 0,
            tutorFeedback: feedback,
          },
        });
      }

      const freshAnswers = await tx.examAnswer.findMany({
        where: { attemptId: attempt.id },
      });

      const questions = attempt.exam.questions.map((eq) => eq.question);
      const answersByQuestionId = new Map(
        freshAnswers.map((ans) => [
          ans.questionId,
          {
            answerJson: ans.answerJson,
            earnedPoints: ans.earnedPoints,
          },
        ]),
      );

      const evaluated = evaluateExamAttempt(questions, answersByQuestionId);

      const updatedAttempt = await tx.examAttempt.update({
        where: { id: attempt.id },
        data: {
          autoScore: evaluated.autoScore,
          manualScore: evaluated.manualScore,
          maxTotalPoints: evaluated.maxTotalPoints,
          finalScore: evaluated.finalScore,
          status: evaluated.status,
        },
      });

      return { updatedAttempt, evaluated };
    });

    return NextResponse.json({
      ok: true,
      action: "gradeEssays",
      attempt: result.updatedAttempt,
      totals: result.evaluated,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal memproses sesi ujian.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
