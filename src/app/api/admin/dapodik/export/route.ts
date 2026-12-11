import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildCsvBuffer, buildXlsxBuffer } from "@/lib/xlsx";
import { recordAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const session = await getSession();
  // PRD §3.2 RBAC: Both ADMIN and KEPALA_PKBM are authorized to export Dapodik files
  if (
    !session ||
    (session.role !== "ADMIN" && session.role !== "KEPALA_PKBM")
  ) {
    return NextResponse.json(
      { error: "Akses ditolak. Khusus Operator / Kepala PKBM." },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(request.url);
  const exportType = (searchParams.get("type") ?? "f-pd").toLowerCase();
  const format = (searchParams.get("format") ?? "xlsx").toLowerCase();

  const institution = await prisma.institutionSetting.findUnique({
    where: { id: "default" },
  });
  const npsn = institution?.npsn ?? "P9984210";

  let sheetName = "Dapodik F-PD";
  let fileBase = "Dapodik-F-PD-Warga-Belajar";
  let headers: string[] = [];
  let rows: Array<Array<string | number>> = [];

  if (exportType === "rombel") {
    sheetName = "Rombel PKBM";
    fileBase = "Dapodik-Rombel-Anggota";
    const classrooms = await prisma.classroom.findMany({
      include: {
        program: true,
        academicYear: true,
        waliTutor: { include: { user: true } },
        enrollments: {
          include: { student: { include: { user: true } } },
          orderBy: { student: { user: { name: "asc" } } },
        },
      },
      orderBy: { name: "asc" },
    });

    headers = [
      "NPSN",
      "Tahun Ajaran",
      "Semester",
      "Program",
      "Nama Rombel",
      "Fase",
      "Tingkat/Kelas",
      "Wali Rombel",
      "NUPTK Wali",
      "NISN Warga Belajar",
      "NIK Warga Belajar",
      "Nama Warga Belajar",
      "Jalur Biaya",
      "Status Anggota",
    ];

    for (const c of classrooms) {
      if (c.enrollments.length === 0) {
        rows.push([
          npsn,
          c.academicYear.name,
          c.academicYear.semester,
          c.program.code,
          c.name,
          c.phase,
          c.gradeLevel,
          c.waliTutor?.user.name ?? "-",
          c.waliTutor?.nuptk ?? "-",
          "-",
          "-",
          "(Belum ada anggota)",
          "-",
          "-",
        ]);
      } else {
        for (const e of c.enrollments) {
          rows.push([
            npsn,
            c.academicYear.name,
            c.academicYear.semester,
            c.program.code,
            c.name,
            c.phase,
            c.gradeLevel,
            c.waliTutor?.user.name ?? "-",
            c.waliTutor?.nuptk ?? "-",
            e.student.nisn,
            e.student.nik,
            e.student.user.name,
            e.student.fundingType,
            e.status,
          ]);
        }
      }
    }
  } else if (exportType === "nilai") {
    sheetName = "Rekap Nilai Semester";
    fileBase = "Dapodik-Rekap-Nilai-Semester";
    const grades = await prisma.subjectGrade.findMany({
      include: {
        student: { include: { user: true } },
        teachingAssignment: {
          include: {
            subject: true,
            classroom: { include: { academicYear: true, program: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    headers = [
      "NPSN",
      "Tahun Ajaran",
      "Semester",
      "Program",
      "Rombel",
      "NISN",
      "Nama Warga Belajar",
      "Kode Mapel",
      "Mata Pelajaran",
      "Kelompok",
      "Target SKK",
      "Nilai Tugas",
      "Nilai Ujian CBT",
      "Nilai Akhir",
      "Predikat",
      "Capaian Kompetensi",
    ];

    rows = grades.map((g) => [
      npsn,
      g.teachingAssignment.classroom.academicYear.name,
      g.teachingAssignment.classroom.academicYear.semester,
      g.teachingAssignment.classroom.program.code,
      g.teachingAssignment.classroom.name,
      g.student.nisn,
      g.student.user.name,
      g.teachingAssignment.subject.code,
      g.teachingAssignment.subject.name,
      g.teachingAssignment.subject.category,
      g.teachingAssignment.subject.targetSkk,
      g.assignmentScore,
      g.examScore,
      g.finalScore,
      g.predicate,
      g.competencyNote,
    ]);
  } else {
    // Default: F-PD (Formulir Peserta Didik Kesetaraan)
    const students = await prisma.studentProfile.findMany({
      include: {
        user: true,
        enrollments: {
          where: { status: "AKTIF" },
          include: { classroom: { include: { program: true } } },
        },
      },
      orderBy: { user: { name: "asc" } },
    });

    headers = [
      "NPSN PKBM",
      "Nama Lengkap",
      "NISN (10 Digit)",
      "NIK (16 Digit)",
      "Tempat Lahir",
      "Tanggal Lahir (YYYY-MM-DD)",
      "Nama Ibu Kandung",
      "Alamat Domisili",
      "No HP / WA",
      "Email Akun LMS",
      "Program Kesetaraan",
      "Rombel Aktif",
      "Jalur Pembiayaan",
      "Status Warga Belajar",
      "Validasi Dapodik",
    ];

    rows = students.map((s) => {
      const room = s.enrollments[0]?.classroom;
      const valid =
        /^\d{16}$/.test(s.nik) &&
        /^\d{10}$/.test(s.nisn) &&
        s.motherName.trim().length >= 2 &&
        /^\d{4}-\d{2}-\d{2}$/.test(s.birthDate);
      return [
        npsn,
        s.user.name,
        s.nisn,
        s.nik,
        s.birthPlace,
        s.birthDate,
        s.motherName,
        s.address,
        s.user.phone ?? "-",
        s.user.email,
        room?.program.code ?? "-",
        room?.name ?? "Belum masuk rombel",
        s.fundingType,
        s.status,
        valid ? "LENGKAP" : "PERLU LENGKAPI",
      ];
    });
  }

  await recordAuditLog({
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role,
    action: "DAPODIK_EXPORT",
    targetType: "DapodikExport",
    summary: `Mengunduh file bantu Dapodik (${exportType.toUpperCase()} - .${format}) sebanyak ${rows.length} baris.`,
  });

  if (format === "csv") {
    const buf = buildCsvBuffer(headers, rows);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileBase}.csv"`,
      },
    });
  }

  const buf = buildXlsxBuffer(sheetName, headers, rows);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
    },
  });
}
