import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";
import { getRomanMonth, pickActiveEnrollment } from "@/lib/skk";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("issueDocument"),
    studentId: z.string().min(1),
    docType: z.enum(["SURAT_AKTIF", "SKL", "SERTIFIKAT", "RAPOR"]),
    title: z.string().trim().min(5),
    bodyText: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal("forwardToKepala"),
    documentId: z.string().min(1),
    bodyText: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal("rejectRequest"),
    documentId: z.string().min(1),
    rejectionNote: z
      .string()
      .trim()
      .min(4, "Tuliskan alasan penolakan minimal 4 karakter")
      .max(400),
  }),
  z.object({
    action: z.literal("revokeDocument"),
    documentId: z.string().min(1),
  }),
]);

async function generateOfficialCodes(docType: string) {
  const now = new Date();
  const year = now.getFullYear();
  const romanMonth = getRomanMonth(now);
  const count = await prisma.digitalDocument.count();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const shortType =
    docType === "SURAT_AKTIF"
      ? "AKTIF"
      : docType === "SERTIFIKAT"
        ? "SERT"
        : docType;

  return {
    docNumber: `${String(count + 50).padStart(3, "0")}-${suffix}/PKBM-TM/${shortType}/${romanMonth}/${year}`,
    verifyCode: `TM-${year}-${shortType}-${String(count + 1).padStart(3, "0")}${suffix}`,
  };
}

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data dokumen tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.action === "issueDocument") {
    const student = await prisma.studentProfile.findUnique({
      where: { id: data.studentId },
      include: {
        user: true,
        enrollments: {
          where: { status: "AKTIF" },
          include: {
            classroom: { include: { program: true, academicYear: true } },
            reportCard: true,
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "Warga belajar tidak ditemukan." },
        { status: 404 },
      );
    }

    const activeEnrollment = pickActiveEnrollment(student.enrollments);
    const room = activeEnrollment?.classroom;
    const codes = await generateOfficialCodes(data.docType);

    const doc = await prisma.digitalDocument.create({
      data: {
        studentId: student.id,
        docType: data.docType,
        docNumber: codes.docNumber,
        verifyCode: codes.verifyCode,
        title: data.title,
        recipientName: student.user.name,
        recipientNisn: student.nisn,
        programName: room
          ? `${room.program.name} (${room.program.equivalentLevel}) — Fase ${room.phase}`
          : "Pendidikan Kesetaraan PKBM",
        academicPeriod: room
          ? `Semester ${room.academicYear.semester} ${room.academicYear.name}`
          : "2026/2027",
        bodyText: data.bodyText || null,
        status: "PENDING_APPROVAL",
      },
    });

    if (data.docType === "RAPOR" && activeEnrollment) {
      await prisma.reportCard.upsert({
        where: { enrollmentId: activeEnrollment.id },
        update: {
          status: "SUBMITTED",
          digitalDocumentId: doc.id,
        },
        create: {
          enrollmentId: activeEnrollment.id,
          waliNotes:
            "Telah mengikuti pembelajaran pendidikan kesetaraan semester ini dengan baik.",
          status: "SUBMITTED",
          digitalDocumentId: doc.id,
        },
      });
    }

    return NextResponse.json({ ok: true, document: doc }, { status: 201 });
  }

  if (data.action === "forwardToKepala") {
    const existing = await prisma.digitalDocument.findUnique({
      where: { id: data.documentId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan." },
        { status: 404 },
      );
    }

    const codes = existing.docNumber.startsWith("REQ-")
      ? await generateOfficialCodes(existing.docType)
      : { docNumber: existing.docNumber, verifyCode: existing.verifyCode };

    const updated = await prisma.digitalDocument.update({
      where: { id: existing.id },
      data: {
        docNumber: codes.docNumber,
        verifyCode: codes.verifyCode,
        ...(data.bodyText ? { bodyText: data.bodyText } : {}),
        rejectionNote: null,
        status: "PENDING_APPROVAL",
      },
    });
    return NextResponse.json({ ok: true, document: updated });
  }

  if (data.action === "rejectRequest") {
    const existing = await prisma.digitalDocument.findUnique({
      where: { id: data.documentId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan." },
        { status: 404 },
      );
    }
    const updated = await prisma.digitalDocument.update({
      where: { id: existing.id },
      data: {
        status: "REJECTED",
        rejectionNote: data.rejectionNote,
      },
    });
    return NextResponse.json({ ok: true, document: updated });
  }

  // revokeDocument
  const updated = await prisma.digitalDocument.update({
    where: { id: data.documentId },
    data: { status: "REVOKED" },
  });
  return NextResponse.json({ ok: true, document: updated });
}
