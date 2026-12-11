import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRomanMonth } from "@/lib/skk";

const waliReportSchema = z.object({
  enrollmentId: z.string().min(1),
  waliNotes: z.string().trim().min(5, "Catatan Wali Rombel wajib diisi"),
  p5Notes: z.string().trim().optional().or(z.literal("")),
  sickDays: z.coerce.number().int().min(0).max(200).default(0),
  permitDays: z.coerce.number().int().min(0).max(200).default(0),
  alphaDays: z.coerce.number().int().min(0).max(200).default(0),
  promotionDecision: z.string().trim().optional().or(z.literal("")),
  submitForApproval: z.boolean().default(false),
});

async function makeUniqueRaporCodes() {
  const now = new Date();
  const year = now.getFullYear();
  const romanMonth = getRomanMonth(now);
  const count = await prisma.digitalDocument.count();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return {
    docNumber: `${String(count + 45).padStart(3, "0")}-${suffix}/PKBM-TM/RPR/${romanMonth}/${year}`,
    verifyCode: `TM-${year}-RAPOR-${String(count + 1).padStart(3, "0")}${suffix}`,
  };
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = waliReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data rapor tidak valid." },
      { status: 400 },
    );
  }

  const enrollment = await prisma.enrollment.findFirst({
    where: {
      id: parsed.data.enrollmentId,
      ...(session.role === "TUTOR"
        ? { classroom: { waliTutor: { userId: session.userId } } }
        : {}),
    },
    include: {
      student: { include: { user: true } },
      classroom: {
        include: {
          program: true,
          academicYear: true,
        },
      },
      reportCard: { include: { digitalDocument: true } },
    },
  });

  if (!enrollment) {
    return NextResponse.json(
      { error: "Data warga belajar tidak berada di rombel perwalian Anda." },
      { status: 403 },
    );
  }

  if (enrollment.reportCard?.status === "APPROVED") {
    return NextResponse.json(
      { error: "E-Rapor ini sudah disahkan Kepala PKBM dan bersifat terkunci." },
      { status: 400 },
    );
  }

  const { submitForApproval } = parsed.data;
  let digitalDocumentId = enrollment.reportCard?.digitalDocumentId ?? null;

  if (submitForApproval && !digitalDocumentId) {
    const codes = await makeUniqueRaporCodes();
    const doc = await prisma.digitalDocument.create({
      data: {
        studentId: enrollment.student.id,
        docType: "RAPOR",
        docNumber: codes.docNumber,
        verifyCode: codes.verifyCode,
        title: `E-Rapor Kesetaraan Semester ${enrollment.classroom.academicYear.semester} — ${enrollment.classroom.program.name}`,
        recipientName: enrollment.student.user.name,
        recipientNisn: enrollment.student.nisn,
        programName: `${enrollment.classroom.program.name} (${enrollment.classroom.program.equivalentLevel}) — Fase ${enrollment.classroom.phase}`,
        academicPeriod: `Semester ${enrollment.classroom.academicYear.semester} ${enrollment.classroom.academicYear.name}`,
        status: "PENDING_APPROVAL",
      },
    });
    digitalDocumentId = doc.id;
  } else if (submitForApproval && digitalDocumentId) {
    await prisma.digitalDocument.update({
      where: { id: digitalDocumentId },
      data: { status: "PENDING_APPROVAL" },
    });
  }

  const reportCard = await prisma.reportCard.upsert({
    where: { enrollmentId: enrollment.id },
    update: {
      waliNotes: parsed.data.waliNotes,
      p5Notes: parsed.data.p5Notes || null,
      sickDays: parsed.data.sickDays,
      permitDays: parsed.data.permitDays,
      alphaDays: parsed.data.alphaDays,
      promotionDecision:
        parsed.data.promotionDecision || "Tuntas Semester Berjalan",
      status: submitForApproval ? "SUBMITTED" : "DRAFT",
      digitalDocumentId,
    },
    create: {
      enrollmentId: enrollment.id,
      waliNotes: parsed.data.waliNotes,
      p5Notes: parsed.data.p5Notes || null,
      sickDays: parsed.data.sickDays,
      permitDays: parsed.data.permitDays,
      alphaDays: parsed.data.alphaDays,
      promotionDecision:
        parsed.data.promotionDecision || "Tuntas Semester Berjalan",
      status: submitForApproval ? "SUBMITTED" : "DRAFT",
      digitalDocumentId,
    },
  });

  return NextResponse.json({ ok: true, reportCard });
}
