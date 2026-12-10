import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import type { ChoiceOption, QuestionType } from "@/lib/cbt";
import { prisma } from "@/lib/prisma";

const optionItemSchema = z.object({
  key: z.string().trim().min(1, "Kode opsi wajib diisi."),
  text: z.string().trim().min(1, "Teks opsi jawaban tidak boleh kosong."),
});

const createQuestionSchema = z.object({
  subjectId: z.string().trim().min(1, "Mata pelajaran wajib dipilih."),
  type: z.enum(["PG", "PG_KOMPLEKS", "ISIAN_SINGKAT", "ESAI"], {
    errorMap: () => ({ message: "Tipe soal AKM tidak valid." }),
  }),
  difficulty: z.enum(["MUDAH", "SEDANG", "SULIT"]).default("SEDANG"),
  prompt: z.string().trim().min(5, "Pertanyaan soal minimal 5 karakter."),
  options: z.array(optionItemSchema).optional(),
  correctAnswer: z.union([z.string(), z.array(z.string())]),
  points: z.coerce
    .number()
    .int()
    .min(1, "Bobot poin minimal 1.")
    .max(100, "Bobot poin maksimal 100.")
    .default(10),
  explanation: z.string().trim().optional().nullable(),
});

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
        return {
          ok: false,
          error: `Kode opsi "${opt.key}" duplikat.`,
        };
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

    // PG_KOMPLEKS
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

  // ESAI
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

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const raw = (await request.json()) as unknown;
    const parsed = createQuestionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data butir soal tidak valid.",
        },
        { status: 400 },
      );
    }

    const tutor = await prisma.tutorProfile.findUnique({
      where: { userId: session.userId },
      select: { id: true },
    });

    if (session.role === "TUTOR") {
      if (!tutor) {
        return NextResponse.json(
          { error: "Profil Tutor tidak ditemukan." },
          { status: 403 },
        );
      }
      const teachesSubject = await prisma.teachingAssignment.findFirst({
        where: {
          tutorId: tutor.id,
          subjectId: parsed.data.subjectId,
        },
        select: { id: true },
      });
      if (!teachesSubject) {
        return NextResponse.json(
          { error: "Anda tidak mengampu mata pelajaran tersebut." },
          { status: 403 },
        );
      }
    } else {
      const subjectExists = await prisma.subject.findUnique({
        where: { id: parsed.data.subjectId },
        select: { id: true },
      });
      if (!subjectExists) {
        return NextResponse.json(
          { error: "Mata pelajaran tidak ditemukan." },
          { status: 404 },
        );
      }
    }

    const normalized = normalizeAndValidateQuestionPayload({
      type: parsed.data.type,
      options: parsed.data.options,
      correctAnswer: parsed.data.correctAnswer,
    });
    if (!normalized.ok) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }

    const question = await prisma.questionBankItem.create({
      data: {
        subjectId: parsed.data.subjectId,
        createdByTutorId: tutor?.id ?? null,
        type: parsed.data.type,
        difficulty: parsed.data.difficulty,
        prompt: parsed.data.prompt,
        optionsJson: normalized.optionsJson,
        correctAnswerJson: normalized.correctAnswerJson,
        points: parsed.data.points,
        explanation: parsed.data.explanation?.trim() || null,
      },
    });

    return NextResponse.json({ ok: true, question }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal menyimpan butir soal.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
