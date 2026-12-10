import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jpToSkk, type LearningMode } from "@/lib/skk";

const checkinSchema = z.object({
  sessionId: z.string().trim().min(1).optional(),
  code: z.string().trim().min(1, "Kode presensi wajib diisi."),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") {
    return NextResponse.json(
      { error: "Hanya Warga Belajar yang dapat melakukan check-in presensi." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = checkinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Kode presensi tidak valid." },
      { status: 400 },
    );
  }

  const code = parsed.data.code.trim().toUpperCase();
  if (!code) {
    return NextResponse.json(
      { error: "Kode presensi wajib diisi." },
      { status: 400 },
    );
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    select: { id: true },
  });

  if (!student) {
    return NextResponse.json(
      { error: "Profil Warga Belajar tidak ditemukan." },
      { status: 404 },
    );
  }

  const sess = await prisma.classSession.findFirst({
    where: {
      attendanceCode: code,
      ...(parsed.data.sessionId ? { id: parsed.data.sessionId } : {}),
      teachingAssignment: {
        classroom: {
          enrollments: {
            some: {
              studentId: student.id,
              status: "AKTIF",
            },
          },
        },
      },
    },
    orderBy: { scheduledAt: "desc" },
    include: {
      teachingAssignment: {
        include: {
          subject: { select: { name: true } },
        },
      },
    },
  });

  if (!sess) {
    return NextResponse.json(
      {
        error:
          "Kode presensi tidak ditemukan pada kelas Rombel aktif Anda. Pastikan kode dari Tutor sudah benar.",
      },
      { status: 404 },
    );
  }

  if (sess.codeExpiresAt && sess.codeExpiresAt.getTime() < Date.now()) {
    return NextResponse.json(
      {
        error:
          "Kode presensi sesi ini sudah ditutup atau kedaluwarsa. Hubungi Tutor Anda.",
      },
      { status: 400 },
    );
  }

  const rawSkk = jpToSkk(sess.mode as LearningMode, sess.durationJp);
  const skkEarned = Math.round(rawSkk * 100) / 100;

  const existingAttendance = await prisma.attendance.findUnique({
    where: {
      sessionId_studentId: {
        sessionId: sess.id,
        studentId: student.id,
      },
    },
  });

  if (existingAttendance?.status === "HADIR") {
    return NextResponse.json({
      ok: true,
      alreadyCheckedIn: true,
      skkEarned,
      sessionId: sess.id,
      sessionTitle: sess.title,
      subjectName: sess.teachingAssignment.subject.name,
    });
  }

  const attendance = await prisma.attendance.upsert({
    where: {
      sessionId_studentId: {
        sessionId: sess.id,
        studentId: student.id,
      },
    },
    create: {
      sessionId: sess.id,
      studentId: student.id,
      status: "HADIR",
      checkedInAt: new Date(),
    },
    update: {
      status: "HADIR",
      checkedInAt: new Date(),
    },
  });

  return NextResponse.json({
    ok: true,
    alreadyCheckedIn: false,
    skkEarned,
    sessionId: sess.id,
    sessionTitle: sess.title,
    subjectName: sess.teachingAssignment.subject.name,
    attendance,
  });
}
