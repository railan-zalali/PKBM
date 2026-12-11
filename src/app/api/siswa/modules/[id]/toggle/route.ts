import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
  });
  if (!student) {
    return NextResponse.json(
      { error: "Profil warga belajar tidak ditemukan." },
      { status: 404 },
    );
  }

  const { id: moduleId } = await context.params;

  // Enforce enrollment ownership to prevent IDOR across classrooms
  const allowedModule = await prisma.learningModule.findFirst({
    where: {
      id: moduleId,
      isPublished: true,
      teachingAssignment: {
        classroom: {
          enrollments: {
            some: { studentId: student.id, status: "AKTIF" },
          },
        },
      },
    },
    select: { id: true },
  });

  if (!allowedModule) {
    return NextResponse.json(
      { error: "Modul tidak ditemukan di kelas yang Anda ikuti." },
      { status: 404 },
    );
  }

  const existing = await prisma.moduleProgress.findUnique({
    where: { moduleId_studentId: { moduleId, studentId: student.id } },
  });

  if (existing) {
    await prisma.moduleProgress.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, completed: false });
  }

  // PRD §5.2B: completion only allowed after the student opened the module
  const viewed = await prisma.moduleView.findUnique({
    where: { moduleId_studentId: { moduleId, studentId: student.id } },
    select: { id: true },
  });
  if (!viewed) {
    return NextResponse.json(
      { error: "Buka dan baca materi modul terlebih dahulu sebelum menandai selesai." },
      { status: 409 },
    );
  }

  await prisma.moduleProgress.create({
    data: { moduleId, studentId: student.id },
  });
  return NextResponse.json({ ok: true, completed: true });
}
