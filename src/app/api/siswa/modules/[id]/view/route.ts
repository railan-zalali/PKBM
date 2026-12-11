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
  const student = await prisma.studentProfile.findUnique({ where: { userId: session.userId } });
  if (!student) return NextResponse.json({ error: "Profil tidak ditemukan." }, { status: 404 });

  const { id: moduleId } = await context.params;
  const allowed = await prisma.learningModule.findFirst({
    where: {
      id: moduleId,
      isPublished: true,
      teachingAssignment: {
        classroom: { enrollments: { some: { studentId: student.id, status: "AKTIF" } } },
      },
    },
    select: { id: true },
  });
  if (!allowed) {
    return NextResponse.json({ error: "Modul tidak ditemukan di kelas Anda." }, { status: 404 });
  }

  await prisma.moduleView.upsert({
    where: { moduleId_studentId: { moduleId, studentId: student.id } },
    update: {},
    create: { moduleId, studentId: student.id },
  });
  return NextResponse.json({ ok: true });
}
