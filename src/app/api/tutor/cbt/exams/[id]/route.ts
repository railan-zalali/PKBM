import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { evaluateExamAttempt } from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

const patchExamSchema = z.object({
  title: z.string().trim().min(3, "Judul ujian minimal 3 karakter.").optional(),
  category: z.enum(["KUIS_MODUL", "PTS", "PAS", "TRYOUT_UPK"]).optional(),
  description: z
    .string()
    .trim()
    .min(3, "Deskripsi ujian minimal 3 karakter.")
    .optional(),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(5, "Durasi minimal 5 menit.")
    .max(240, "Durasi maksimal 240 menit.")
    .optional(),
  startAt: z.string().trim().min(1).optional(),
  endAt: z.string().trim().min(1).optional(),
  accessToken: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => v === "" || /^[A-Z0-9]{4,12}$/.test(v),
      "Token ruang ujian harus 4–12 karakter huruf kapital/angka tanpa spasi.",
    )
    .optional()
    .nullable(),
  shuffleQuestions: z.boolean().optional(),
  shuffleOptions: z.boolean().optional(),
  maxTabSwitches: z.coerce.number().int().min(0).max(20).optional(),
  showScore: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  questionIds: z
    .array(z.string().trim().min(1))
    .min(1, "Pilih minimal 1 butir soal.")
    .optional(),
});

async function authorizeExamAccess(examId: string, userId: string, role: string) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      teachingAssignment: {
        select: {
          id: true,
          subjectId: true,
          tutor: { select: { userId: true } },
        },
      },
    },
  });

  if (!exam) {
    return { status: 404 as const, error: "Ujian tidak ditemukan." };
  }

  if (role === "TUTOR" && exam.teachingAssignment.tutor.userId !== userId) {
    return {
      status: 403 as const,
      error: "Anda bukan pengampu kelas untuk ujian ini.",
    };
  }

  return { status: 200 as const, exam };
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
  const authResult = await authorizeExamAccess(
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
  const existing = authResult.exam;

  try {
    const raw = (await request.json()) as unknown;
    const parsed = patchExamSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data pembaruan ujian tidak valid.",
        },
        { status: 400 },
      );
    }

    const nextStartAt = parsed.data.startAt
      ? new Date(parsed.data.startAt)
      : existing.startAt;
    const nextEndAt = parsed.data.endAt
      ? new Date(parsed.data.endAt)
      : existing.endAt;

    if (
      Number.isNaN(nextStartAt.getTime()) ||
      Number.isNaN(nextEndAt.getTime())
    ) {
      return NextResponse.json(
        { error: "Format waktu buka atau waktu tutup ujian tidak valid." },
        { status: 400 },
      );
    }

    if (nextEndAt <= nextStartAt) {
      return NextResponse.json(
        { error: "Waktu tutup ujian harus setelah waktu buka ujian." },
        { status: 400 },
      );
    }

    let uniqueQuestionIds: string[] | null = null;
    if (parsed.data.questionIds !== undefined) {
      uniqueQuestionIds = Array.from(new Set(parsed.data.questionIds));
      const matching = await prisma.questionBankItem.findMany({
        where: {
          id: { in: uniqueQuestionIds },
          subjectId: existing.teachingAssignment.subjectId,
        },
        select: { id: true },
      });
      if (matching.length !== uniqueQuestionIds.length) {
        return NextResponse.json(
          {
            error:
              "Sebagian butir soal tidak ditemukan atau bukan milik mata pelajaran ujian ini.",
          },
          { status: 400 },
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedExam = await tx.exam.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.title !== undefined
            ? { title: parsed.data.title }
            : {}),
          ...(parsed.data.category !== undefined
            ? { category: parsed.data.category }
            : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description }
            : {}),
          ...(parsed.data.durationMinutes !== undefined
            ? { durationMinutes: parsed.data.durationMinutes }
            : {}),
          ...(parsed.data.startAt !== undefined
            ? { startAt: nextStartAt }
            : {}),
          ...(parsed.data.endAt !== undefined ? { endAt: nextEndAt } : {}),
          ...(parsed.data.accessToken !== undefined
            ? {
                accessToken:
                  parsed.data.accessToken?.trim().toUpperCase() || null,
              }
            : {}),
          ...(parsed.data.shuffleQuestions !== undefined
            ? { shuffleQuestions: parsed.data.shuffleQuestions }
            : {}),
          ...(parsed.data.shuffleOptions !== undefined
            ? { shuffleOptions: parsed.data.shuffleOptions }
            : {}),
          ...(parsed.data.maxTabSwitches !== undefined
            ? { maxTabSwitches: parsed.data.maxTabSwitches }
            : {}),
          ...(parsed.data.showScore !== undefined
            ? { showScore: parsed.data.showScore }
            : {}),
          ...(parsed.data.isPublished !== undefined
            ? { isPublished: parsed.data.isPublished }
            : {}),
        },
      });

      if (uniqueQuestionIds !== null) {
        await tx.examQuestion.deleteMany({ where: { examId: existing.id } });
        await tx.examQuestion.createMany({
          data: uniqueQuestionIds.map((questionId, idx) => ({
            examId: existing.id,
            questionId,
            orderIndex: idx + 1,
          })),
        });
      }

      return updatedExam;
    });

    if (uniqueQuestionIds !== null) {
      const refreshedExam = await prisma.exam.findUnique({
        where: { id: existing.id },
        include: {
          questions: { include: { question: true } },
          attempts: {
            where: { status: { in: ["SUBMITTED", "GRADED"] } },
            include: { answers: true },
          },
        },
      });
      if (refreshedExam && refreshedExam.attempts.length > 0) {
        const gradable = refreshedExam.questions.map((eq) => eq.question);
        for (const att of refreshedExam.attempts) {
          const ansMap = new Map(
            att.answers.map((a) => [
              a.questionId,
              { answerJson: a.answerJson, earnedPoints: a.earnedPoints },
            ]),
          );
          const totals = evaluateExamAttempt(gradable, ansMap);
          await prisma.examAttempt.update({
            where: { id: att.id },
            data: {
              status: totals.status,
              autoScore: totals.autoScore,
              manualScore: totals.manualScore,
              maxTotalPoints: totals.maxTotalPoints,
              finalScore: totals.finalScore,
            },
          });
        }
      }
    }

    return NextResponse.json({ ok: true, exam: updated });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal memperbarui ujian CBT.";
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
  const authResult = await authorizeExamAccess(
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

  await prisma.exam.delete({ where: { id: authResult.exam.id } });

  return NextResponse.json({ ok: true });
}
