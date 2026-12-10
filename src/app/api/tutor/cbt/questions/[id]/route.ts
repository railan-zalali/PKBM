import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  safeParseJson,
  type ChoiceOption,
  type QuestionType,
} from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

function normalizeAndValidateQuestionPayload(input: {
  type: QuestionType;
  options?: ChoiceOption[];
  correctAnswer: string | string[];
}):
  | { ok: true; optionsJson: string | null; correctAnswerJson: string }
  | { ok: false; error: string } {
  const { type, options, correctAnswer } = input;

  if (type === "PG" || type === "PG_KOMPLEKS") {
    const cleanedOptions = (options ?? [])
      .map((opt) => ({
        key: opt.key.trim().toUpperCase(),
        text: opt.text.trim(),
      }))
      .filter((opt) => opt.key.length > 0 && opt.text.length > 0);

    if (cleanedOptions.length < 2) {
      return {
        ok: false,
        error: "Soal Pilihan Ganda memerlukan minimal 2 opsi jawaban.",
      };
    }

    const keySet = new Set<string>();
    for (const opt of cleanedOptions) {
      if (keySet.has(opt.key)) {
        return { ok: false, error: `Kode opsi "${opt.key}" duplikat.` };
      }
      keySet.add(opt.key);
    }

    if (type === "PG") {
      if (typeof correctAnswer !== "string") {
        return {
          ok: false,
          error: "Kunci jawaban Pilihan Ganda harus berupa 1 kode opsi (misal: A).",
        };
      }
      const key = correctAnswer.trim().toUpperCase();
      if (!key || !keySet.has(key)) {
        return {
          ok: false,
          error: "Kunci jawaban Pilihan Ganda harus sesuai dengan salah satu opsi.",
        };
      }
      return {
        ok: true,
        optionsJson: JSON.stringify(cleanedOptions),
        correctAnswerJson: JSON.stringify(key),
      };
    }

    const rawArr = Array.isArray(correctAnswer)
      ? correctAnswer
      : typeof correctAnswer === "string" && correctAnswer.trim()
        ? correctAnswer.split(",")
        : [];
    const normalizedKeys = Array.from(
      new Set(rawArr.map((k) => k.trim().toUpperCase()).filter(Boolean)),
    );

    if (normalizedKeys.length < 1) {
      return {
        ok: false,
        error: "Pilih minimal 1 kunci jawaban benar untuk Pilihan Ganda Kompleks.",
      };
    }
    for (const k of normalizedKeys) {
      if (!keySet.has(k)) {
        return {
          ok: false,
          error: `Kunci jawaban "${k}" tidak ditemukan pada daftar opsi.`,
        };
      }
    }
    return {
      ok: true,
      optionsJson: JSON.stringify(cleanedOptions),
      correctAnswerJson: JSON.stringify(normalizedKeys),
    };
  }

  if (type === "ISIAN_SINGKAT") {
    if (typeof correctAnswer !== "string") {
      return {
        ok: false,
        error: "Kunci jawaban Isian Singkat harus berupa teks.",
      };
    }
    const variants = correctAnswer
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    if (variants.length < 1) {
      return {
        ok: false,
        error: "Masukkan minimal 1 variasi kunci jawaban Isian Singkat.",
      };
    }
    return {
      ok: true,
      optionsJson: null,
      correctAnswerJson: JSON.stringify(variants.join("|")),
    };
  }

  if (typeof correctAnswer !== "string" || correctAnswer.trim().length < 3) {
    return {
      ok: false,
      error: "Rubrik penilaian / acuan jawaban Esai minimal 3 karakter.",
    };
  }

  return {
    ok: true,
    optionsJson: null,
    correctAnswerJson: JSON.stringify(correctAnswer.trim()),
  };
}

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
