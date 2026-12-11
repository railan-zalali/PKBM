import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { normalizeAndValidateQuestionPayload } from "@/lib/cbt";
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
