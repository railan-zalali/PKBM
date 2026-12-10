import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const gradeSchema = z.object({
  submissionId: z.string().min(1),
  score: z.coerce.number().int().min(0, "Nilai tidak boleh negatif"),
  feedback: z.string().trim().max(1500).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data penilaian tidak valid." },
      { status: 400 },
    );
  }

  const submission = await prisma.assignmentSubmission.findFirst({
    where: {
      id: parsed.data.submissionId,
      ...(session.role === "TUTOR"
        ? {
            assignment: {
              teachingAssignment: { tutor: { userId: session.userId } },
            },
          }
        : {}),
    },
    include: { assignment: { select: { maxScore: true } } },
  });

  if (!submission) {
    return NextResponse.json(
      { error: "Kiriman tugas tidak ditemukan atau bukan wewenang Anda." },
      { status: 404 },
    );
  }

  if (parsed.data.score > submission.assignment.maxScore) {
    return NextResponse.json(
      { error: `Nilai maksimal untuk tugas ini adalah ${submission.assignment.maxScore}.` },
      { status: 400 },
    );
  }

  const graded = await prisma.assignmentSubmission.update({
    where: { id: submission.id },
    data: {
      score: parsed.data.score,
      feedback: parsed.data.feedback || null,
      gradedAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true, submission: graded });
}
