import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateTotalSkk, formatDateId, type LearningMode } from "@/lib/skk";
import {
  buildLetterPdf,
  buildReportCardPdf,
  type InstitutionHeaderInfo,
} from "@/lib/pdf";

function docTypeHeaderLabel(docType: string): string {
  switch (docType) {
    case "SURAT_AKTIF":
      return "SURAT KETERANGAN AKTIF BELAJAR";
    case "SKL":
      return "SURAT KETERANGAN LULUS (SKL)";
    case "SERTIFIKAT":
      return "SERTIFIKAT PEMBERDAYAAN & KETERAMPILAN";
    default:
      return "DOKUMEN RESMI PENDIDIKAN KESETARAAN";
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ verifyCode: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { verifyCode } = await context.params;
  const code = verifyCode.trim().toUpperCase();

  const [institution, doc] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.digitalDocument.findUnique({
      where: { verifyCode: code },
      include: {
        student: { include: { user: true } },
        reportCard: {
          include: {
            enrollment: {
              include: {
                student: {
                  include: {
                    user: true,
                    progress: true,
                    attendances: { include: { session: true } },
                  },
                },
                classroom: {
                  include: {
                    program: true,
                    academicYear: true,
                    waliTutor: true,
                    teachingAssignments: {
                      include: {
                        subject: true,
                        modules: { where: { isPublished: true } },
                        sessions: true,
                        subjectGrades: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  if (!doc) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  }

  // Authorization rules
  const isStaff = session.role === "ADMIN" || session.role === "KEPALA_PKBM";
  const isWaliTutor =
    session.role === "TUTOR" &&
    doc.reportCard?.enrollment.classroom.waliTutor?.userId === session.userId;
  const isStudentOwner =
    session.role === "WARGA_BELAJAR" &&
    doc.student?.userId === session.userId &&
    doc.status === "VALID";

  if (!isStaff && !isWaliTutor && !isStudentOwner) {
    return NextResponse.json(
      {
        error:
          session.role === "WARGA_BELAJAR" && doc.status !== "VALID"
            ? "Dokumen masih menunggu pengesahan Kepala PKBM."
            : "Akses unduh dokumen ditolak.",
      },
      { status: 403 },
    );
  }

  const origin = new URL(request.url).origin;
  const verifyUrl = `${origin}/verifikasi/${encodeURIComponent(doc.verifyCode)}`;

  const instInfo: InstitutionHeaderInfo = {
    name: institution?.name ?? "PKBM Tunas Mandiri",
    npsn: institution?.npsn ?? "P9984210",
    accreditation: institution?.accreditation ?? "A (Unggul)",
    accreditationNumber:
      institution?.accreditationNumber ?? "SK BAN-PDM No. 142/BAN-PDM/SK/2024",
    operationalPermit:
      institution?.operationalPermit ?? "421.9/088/Disdik-PNF/2021",
    principalName: institution?.principalName ?? "Drs. Hendra Wijaya, M.Pd.",
    address: institution?.address ?? "Jl. Pendidikan Raya No. 45, Kota Bandung",
    phone: institution?.phone ?? "(022) 720-4812",
    email: institution?.email ?? "halo@pkbmtunasmandiri.sch.id",
  };

  if (doc.docType === "RAPOR") {
    // Load enrollment either from linked ReportCard or student's active enrollment
    let enrollment = doc.reportCard?.enrollment ?? null;
    if (!enrollment && doc.studentId) {
      enrollment = await prisma.enrollment.findFirst({
        where: { studentId: doc.studentId, status: "AKTIF" },
        orderBy: { classroom: { academicYear: { isActive: "desc" } } },
        include: {
          student: {
            include: {
              user: true,
              progress: true,
              attendances: { include: { session: true } },
            },
          },
          classroom: {
            include: {
              program: true,
              academicYear: true,
              waliTutor: true,
              teachingAssignments: {
                include: {
                  subject: true,
                  modules: { where: { isPublished: true } },
                  sessions: true,
                  subjectGrades: true,
                },
              },
            },
          },
        },
      });
    }

    const grades = (enrollment?.classroom.teachingAssignments ?? []).map((ta) => {
      const st = enrollment!.student;
      const sg = ta.subjectGrades.find((g) => g.studentId === st.id);
      const modMap = new Map(ta.modules.map((m) => [m.id, m]));
      const sessIds = new Set(ta.sessions.map((s) => s.id));
      const acts: Array<{ mode: LearningMode; jp: number }> = [];
      for (const p of st.progress) {
        const m = modMap.get(p.moduleId);
        if (m) acts.push({ mode: "MANDIRI", jp: m.estimatedJp });
      }
      for (const att of st.attendances) {
        if (att.status === "HADIR" && sessIds.has(att.sessionId)) {
          acts.push({
            mode: att.session.mode as LearningMode,
            jp: att.session.durationJp,
          });
        }
      }

      return {
        subjectName: ta.subject.name,
        category: ta.subject.category,
        targetSkk: ta.subject.targetSkk,
        achievedSkk: calculateTotalSkk(acts),
        finalScore: sg?.finalScore ?? 0,
        predicate: sg?.predicate ?? "-",
        competencyNote:
          sg?.competencyNote ?? "Mengikuti proses pembelajaran sesuai fase.",
      };
    });

    const allClassroomSessionIds = new Set(
      (enrollment?.classroom.teachingAssignments ?? []).flatMap((ta) =>
        ta.sessions.map((s) => s.id),
      ),
    );
    const hadirCount =
      enrollment?.student.attendances.filter(
        (a) => a.status === "HADIR" && allClassroomSessionIds.has(a.sessionId),
      ).length ?? 0;

    const pdfBuf = buildReportCardPdf({
      institution: instInfo,
      docNumber: doc.docNumber,
      verifyCode: doc.verifyCode,
      verifyUrl,
      status: doc.status,
      approvedAtLabel: doc.approvedAt
        ? formatDateId(doc.approvedAt)
        : formatDateId(doc.createdAt),
      studentName: doc.recipientName,
      nisn: doc.recipientNisn,
      classroomName: enrollment?.classroom.name ?? doc.programName,
      programName: enrollment?.classroom.program.name ?? doc.programName,
      phase: enrollment?.classroom.phase ?? "-",
      academicPeriod: doc.academicPeriod,
      grades,
      attendance: {
        hadir: hadirCount,
        izin: doc.reportCard?.permitDays ?? 0,
        sakit: doc.reportCard?.sickDays ?? 0,
        alpha: doc.reportCard?.alphaDays ?? 0,
      },
      waliNotes:
        doc.reportCard?.waliNotes ??
        "Tetap semangat meningkatkan kemandirian belajar dan keterampilan.",
      p5Notes: doc.reportCard?.p5Notes,
      promotionDecision: doc.reportCard?.promotionDecision,
    });

    return new NextResponse(new Uint8Array(pdfBuf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="ERapor-${doc.verifyCode}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const defaultBody =
    doc.bodyText ||
    `Adalah benar Warga Belajar pada ${doc.programName} (${doc.academicPeriod}) yang terdaftar resmi pada sistem akademik dan Dapodik ${instInfo.name}. Surat keterangan ini diterbitkan untuk dipergunakan sebagaimana mestinya.`;

  const pdfBuf = buildLetterPdf({
    institution: instInfo,
    docTypeLabel: docTypeHeaderLabel(doc.docType),
    docNumber: doc.docNumber,
    verifyCode: doc.verifyCode,
    verifyUrl,
    title: doc.title,
    recipientName: doc.recipientName,
    recipientNisn: doc.recipientNisn,
    programName: doc.programName,
    academicPeriod: doc.academicPeriod,
    bodyText: defaultBody,
    status: doc.status,
    approvedAtLabel: doc.approvedAt
      ? formatDateId(doc.approvedAt)
      : formatDateId(doc.createdAt),
  });

  return new NextResponse(new Uint8Array(pdfBuf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Dokumen-${doc.verifyCode}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
