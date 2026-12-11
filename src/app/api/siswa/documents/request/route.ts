import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pickActiveEnrollment } from "@/lib/skk";

const requestSchema = z.object({
  docType: z.enum(["SURAT_AKTIF", "SKL", "SERTIFIKAT"]),
  requestNote: z
    .string()
    .trim()
    .min(5, "Tuliskan keperluan pengajuan surat minimal 5 karakter")
    .max(400),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pengajuan tidak valid." },
      { status: 400 },
    );
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      user: true,
      enrollments: {
        where: { status: "AKTIF" },
        include: {
          classroom: { include: { program: true, academicYear: true } },
        },
      },
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Profil tidak ditemukan." }, { status: 404 });
  }

  const room = pickActiveEnrollment(student.enrollments)?.classroom;
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  const titleMap: Record<string, string> = {
    SURAT_AKTIF: "Surat Keterangan Aktif Belajar",
    SKL: "Surat Keterangan Lulus (SKL)",
    SERTIFIKAT: "Sertifikat Keterampilan & Projek P5",
  };

  const created = await prisma.digitalDocument.create({
    data: {
      studentId: student.id,
      docType: parsed.data.docType,
      docNumber: `REQ-${year}-${token}`,
      verifyCode: `TM-${year}-${parsed.data.docType.slice(0, 5)}-${token}`,
      title: `${titleMap[parsed.data.docType]} — ${room?.program.name ?? "PKBM"}`,
      recipientName: student.user.name,
      recipientNisn: student.nisn,
      programName: room
        ? `${room.program.name} (${room.program.equivalentLevel}) — Fase ${room.phase}`
        : "Pendidikan Kesetaraan",
      academicPeriod: room
        ? `Semester ${room.academicYear.semester} ${room.academicYear.name}`
        : `${year}/${year + 1}`,
      requestedByStudent: true,
      requestNote: parsed.data.requestNote,
      status: "DRAFT_REQUEST",
    },
  });

  return NextResponse.json({ ok: true, document: created }, { status: 201 });
}
