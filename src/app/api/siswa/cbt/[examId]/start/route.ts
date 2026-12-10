import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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

  const exam = await prisma.exam.findFirst({
    where: {
      id: examId,
      isPublished: true,
      teachingAssignment: {
        classroom: {
          enrollments: {
            some: { studentId: student.id, status: "AKTIF" },
          },
        },
      },
    },
    select: {
      id: true,
      startAt: true,
      endAt: true,
      accessToken: true,
      showScore: true,
    },
  });

  if (!exam) {
    return NextResponse.json(
      { error: "Ujian tidak ditemukan pada kelas aktif Anda." },
      { status: 404 },
    );
  }

  const existing = await prisma.examAttempt.findUnique({
    where: {
      examId_studentId: {
        examId: exam.id,
        studentId: student.id,
      },
    },
  });

  if (
    existing &&
    (existing.status === "SUBMITTED" || existing.status === "GRADED")
  ) {
    return NextResponse.json({
      ok: true,
      attempt: sanitizeAttempt(existing, exam.showScore),
      alreadyFinished: true,
    });
  }

  const now = new Date();
  const isResumingWithExtra =
    existing?.status === "IN_PROGRESS" && existing.extraMinutes > 0;

  if (!isResumingWithExtra) {
    if (now < exam.startAt) {
      return NextResponse.json(
        { error: "Jadwal ujian belum dibuka." },
        { status: 400 },
      );
    }
    if (now > exam.endAt) {
      return NextResponse.json(
        { error: "Waktu pelaksanaan ujian telah berakhir." },
        { status: 400 },
      );
    }
  }

  let body: { token?: string } = {};
  try {
    body = (await request.json()) as { token?: string };
  } catch {
    // Allow empty body when exam has no token
  }

  const requiredToken = exam.accessToken?.trim() ?? "";
  if (requiredToken.length > 0 && !existing) {
    const providedToken = String(body.token ?? "")
      .trim()
      .toUpperCase();
    if (providedToken !== requiredToken.toUpperCase()) {
      return NextResponse.json(
        { error: "Token ruang ujian tidak sesuai." },
        { status: 400 },
      );
    }
  }

  const attempt =
    existing ??
    (await prisma.examAttempt.upsert({
      where: {
        examId_studentId: {
          examId: exam.id,
          studentId: student.id,
        },
      },
      update: {},
      create: {
        examId: exam.id,
        studentId: student.id,
        status: "IN_PROGRESS",
      },
    }));

  return NextResponse.json({
    ok: true,
    attempt: sanitizeAttempt(attempt, exam.showScore),
  });
}

function sanitizeAttempt(
  attempt: {
    id: string;
    examId: string;
    studentId: string;
    startedAt: Date;
    submittedAt: Date | null;
    extraMinutes: number;
    tabSwitchCount: number;
    status: string;
    finalScore: number | null;
  },
  showScore: boolean,
) {
  return {
    id: attempt.id,
    examId: attempt.examId,
    studentId: attempt.studentId,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    extraMinutes: attempt.extraMinutes,
    tabSwitchCount: attempt.tabSwitchCount,
    status: attempt.status,
    finalScore:
      attempt.status !== "IN_PROGRESS" && showScore ? attempt.finalScore : null,
  };
}
