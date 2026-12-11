import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  evaluateExamAttempt,
  normalizeAndValidateQuestionPayload,
  safeParseJson,
  type ChoiceOption,
  type QuestionType,
} from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

const optionItemSchema = z.object({
  key: z.string().trim().min(1, "Kode opsi wajib diisi."),
  text: z.string().trim().min(1, "Teks opsi jawaban tidak boleh kosong."),
});

const patchQuestionSchema = z.object({
  type: z.enum(["PG", "PG_KOMPLEKS", "ISIAN_SINGKAT", "ESAI"]).optional(),
  difficulty: z.enum(["MUDAH", "SEDANG", "SULIT"]).optional(),
  prompt: z
    .string()
    .trim()
    .min(5, "Pertanyaan soal minimal 5 karakter.")
    .optional(),
  options: z.array(optionItemSchema).optional().nullable(),
  correctAnswer: z.union([z.string(), z.array(z.string())]).optional(),
  points: z.coerce
    .number()
    .int()
    .min(1, "Bobot poin minimal 1.")
    .max(100, "Bobot poin maksimal 100.")
    .optional(),
  explanation: z.string().trim().optional().nullable(),
});

async function authorizeQuestionAccess(
  questionId: string,
  userId: string,
  role: string,
) {
  const question = await prisma.questionBankItem.findUnique({
    where: { id: questionId },
  });
  if (!question) {
    return { status: 404 as const, error: "Butir soal tidak ditemukan." };
  }

  if (role === "TUTOR") {
    const teaches = await prisma.teachingAssignment.findFirst({
      where: {
        subjectId: question.subjectId,
        tutor: { userId },
      },
      select: { id: true },
    });
    if (!teaches) {
      return {
        status: 403 as const,
        error: "Anda tidak memiliki wewenang pada mata pelajaran soal ini.",
      };
    }
  }

  return { status: 200 as const, question };
}

/**
 * Re-evaluates all finished ExamAttempts (`SUBMITTED` / `GRADED`) for exams that use
 * `questionId` whenever answer keys or points are updated by a Tutor (BUG-06).
 */
async function rescoreAffectedAttempts(questionId: string): Promise<void> {
  const affectedExams = await prisma.exam.findMany({
    where: {
      questions: { some: { questionId } },
    },
    include: {
      questions: { include: { question: true } },
      attempts: {
        where: { status: { in: ["SUBMITTED", "GRADED"] } },
        include: { answers: true },
      },
    },
  });

  for (const exam of affectedExams) {
    const gradableQuestions = exam.questions.map((eq) => eq.question);
    for (const attempt of exam.attempts) {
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
            status: totals.status,
            autoScore: totals.autoScore,
            manualScore: totals.manualScore,
            maxTotalPoints: totals.maxTotalPoints,
            finalScore: totals.finalScore,
          },
        }),
      ]);
    }
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const authResult = await authorizeQuestionAccess(
    id,
    session.userId,
    session.role,
  );
  if (authResult.status !== 200) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status },
    );
  }
  const existing = authResult.question;

  try {
    const raw = (await request.json()) as unknown;
    const parsed = patchQuestionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data pembaruan soal tidak valid.",
        },
        { status: 400 },
      );
    }

    const nextType = (parsed.data.type ?? existing.type) as QuestionType;
    const nextOptions: ChoiceOption[] | undefined =
      parsed.data.options !== undefined
        ? (parsed.data.options ?? undefined)
        : safeParseJson<ChoiceOption[] | undefined>(
            existing.optionsJson,
            undefined,
          );
    const nextCorrectAnswer: string | string[] =
      parsed.data.correctAnswer !== undefined
        ? parsed.data.correctAnswer
        : safeParseJson<string | string[]>(existing.correctAnswerJson, "");

    const normalized = normalizeAndValidateQuestionPayload({
      type: nextType,
      options: nextOptions,
      correctAnswer: nextCorrectAnswer,
    });
    if (!normalized.ok) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }

    const updated = await prisma.questionBankItem.update({
      where: { id: existing.id },
      data: {
        type: nextType,
        ...(parsed.data.difficulty !== undefined
          ? { difficulty: parsed.data.difficulty }
          : {}),
        ...(parsed.data.prompt !== undefined
          ? { prompt: parsed.data.prompt }
          : {}),
        optionsJson: normalized.optionsJson,
        correctAnswerJson: normalized.correctAnswerJson,
        ...(parsed.data.points !== undefined
          ? { points: parsed.data.points }
          : {}),
        ...(parsed.data.explanation !== undefined
          ? { explanation: parsed.data.explanation?.trim() || null }
          : {}),
      },
    });

    const gradingChanged =
      updated.correctAnswerJson !== existing.correctAnswerJson ||
      updated.points !== existing.points ||
      updated.type !== existing.type;

    if (gradingChanged) {
      await rescoreAffectedAttempts(updated.id);
    }

    return NextResponse.json({ ok: true, question: updated });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal memperbarui butir soal.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const authResult = await authorizeQuestionAccess(
    id,
    session.userId,
    session.role,
  );
  if (authResult.status !== 200) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status },
    );
  }

  await prisma.questionBankItem.delete({
    where: { id: authResult.question.id },
  });

  return NextResponse.json({ ok: true });
}
