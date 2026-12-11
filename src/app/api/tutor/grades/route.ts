import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const saveGradesSchema = z.object({
  teachingAssignmentId: z.string().min(1),
  assignmentWeight: z.coerce.number().int().min(0).max(100),
  examWeight: z.coerce.number().int().min(0).max(100),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        assignmentScore: z.coerce.number().min(0).max(100),
        examScore: z.coerce.number().min(0).max(100),
        competencyNote: z.string().trim().min(5, "Deskripsi kompetensi minimal 5 karakter"),
      }),
    )
    .min(1),
});

function scoreToPredicate(score: number): string {
  if (score >= 88) return "A";
  if (score >= 76) return "B";
  if (score >= 65) return "C";
  return "D";
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = saveGradesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data rekap nilai tidak valid." },
      { status: 400 },
    );
  }

  if (parsed.data.assignmentWeight + parsed.data.examWeight !== 100) {
    return NextResponse.json(
      { error: "Total komposisi bobot Tugas/P5 dan Ujian CBT harus tepat 100%." },
      { status: 400 },
    );
  }

  const ta = await prisma.teachingAssignment.findFirst({
    where: {
      id: parsed.data.teachingAssignmentId,
      ...(session.role === "TUTOR" ? { tutor: { userId: session.userId } } : {}),
    },
    select: { id: true },
  });

  if (!ta) {
    return NextResponse.json(
      { error: "Kelas ampuan tidak ditemukan atau bukan wewenang Anda." },
      { status: 403 },
    );
  }

  const { assignmentWeight, examWeight } = parsed.data;
  await prisma.$transaction(
    parsed.data.entries.map((entry) => {
      const rawFinal =
        (entry.assignmentScore * assignmentWeight +
          entry.examScore * examWeight) /
        100;
      const finalScore = Math.round(rawFinal * 10) / 10;
      const predicate = scoreToPredicate(finalScore);

      return prisma.subjectGrade.upsert({
        where: {
          teachingAssignmentId_studentId: {
            teachingAssignmentId: ta.id,
            studentId: entry.studentId,
          },
        },
        update: {
          assignmentWeight,
          examWeight,
          assignmentScore: entry.assignmentScore,
          examScore: entry.examScore,
          finalScore,
          predicate,
          competencyNote: entry.competencyNote,
        },
        create: {
          teachingAssignmentId: ta.id,
          studentId: entry.studentId,
          assignmentWeight,
          examWeight,
          assignmentScore: entry.assignmentScore,
          examScore: entry.examScore,
          finalScore,
          predicate,
          competencyNote: entry.competencyNote,
        },
      });
    }),
  );

  return NextResponse.json({ ok: true });
}
