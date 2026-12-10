import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createExamSchema = z.object({
  teachingAssignmentId: z
    .string()
    .trim()
    .min(1, "Kelas & mata pelajaran wajib dipilih."),
  category: z.enum(["KUIS_MODUL", "PTS", "PAS", "TRYOUT_UPK"], {
    errorMap: () => ({ message: "Kategori evaluasi CBT tidak valid." }),
  }),
  title: z.string().trim().min(3, "Judul ujian minimal 3 karakter."),
  description: z
    .string()
    .trim()
    .min(3, "Deskripsi / petunjuk ujian minimal 3 karakter."),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(5, "Durasi ujian minimal 5 menit.")
    .max(240, "Durasi ujian maksimal 240 menit."),
  startAt: z.string().trim().min(1, "Waktu buka ujian wajib diisi."),
  endAt: z.string().trim().min(1, "Waktu tutup ujian wajib diisi."),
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
  shuffleQuestions: z.boolean().default(true),
  shuffleOptions: z.boolean().default(true),
  maxTabSwitches: z.coerce
    .number()
    .int()
    .min(0, "Batas pindah tab minimal 0.")
    .max(20, "Batas pindah tab maksimal 20.")
    .default(3),
  showScore: z.boolean().default(true),
  isPublished: z.boolean().default(true),
  questionIds: z
    .array(z.string().trim().min(1))
    .min(1, "Pilih minimal 1 butir soal dari Bank Soal."),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const raw = (await request.json()) as unknown;
    const parsed = createExamSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data jadwal ujian tidak valid.",
        },
        { status: 400 },
      );
    }

    const startDate = new Date(parsed.data.startAt);
    const endDate = new Date(parsed.data.endAt);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: "Format waktu buka atau waktu tutup ujian tidak valid." },
        { status: 400 },
      );
    }
    if (endDate <= startDate) {
      return NextResponse.json(
        { error: "Waktu tutup ujian harus setelah waktu buka ujian." },
        { status: 400 },
      );
    }

    const ta = await prisma.teachingAssignment.findFirst({
      where: {
        id: parsed.data.teachingAssignmentId,
        ...(session.role === "TUTOR"
          ? { tutor: { userId: session.userId } }
          : {}),
      },
      select: { id: true, subjectId: true },
    });

    if (!ta) {
      return NextResponse.json(
        { error: "Kelas ampuan tidak ditemukan atau bukan wewenang Anda." },
        { status: 403 },
      );
    }

    const uniqueQuestionIds = Array.from(new Set(parsed.data.questionIds));
    const matchingQuestions = await prisma.questionBankItem.findMany({
      where: {
        id: { in: uniqueQuestionIds },
        subjectId: ta.subjectId,
      },
      select: { id: true },
    });

    if (matchingQuestions.length !== uniqueQuestionIds.length) {
      return NextResponse.json(
        {
          error:
            "Sebagian butir soal tidak ditemukan atau bukan milik mata pelajaran kelas ini.",
        },
        { status: 400 },
      );
    }

    const cleanToken = parsed.data.accessToken?.trim().toUpperCase() || null;

    const exam = await prisma.$transaction(async (tx) => {
      const created = await tx.exam.create({
        data: {
          teachingAssignmentId: ta.id,
          category: parsed.data.category,
          title: parsed.data.title,
          description: parsed.data.description,
          durationMinutes: parsed.data.durationMinutes,
          startAt: startDate,
          endAt: endDate,
          accessToken: cleanToken,
          shuffleQuestions: parsed.data.shuffleQuestions,
          shuffleOptions: parsed.data.shuffleOptions,
          maxTabSwitches: parsed.data.maxTabSwitches,
          showScore: parsed.data.showScore,
          isPublished: parsed.data.isPublished,
        },
      });

      await tx.examQuestion.createMany({
        data: uniqueQuestionIds.map((questionId, idx) => ({
          examId: created.id,
          questionId,
          orderIndex: idx + 1,
        })),
      });

      return created;
    });

    return NextResponse.json({ ok: true, exam }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal membuat jadwal ujian CBT.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
