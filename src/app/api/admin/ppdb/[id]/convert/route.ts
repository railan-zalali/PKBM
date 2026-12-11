import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { requireAdminApi } from "@/lib/admin-auth";

const convertSchema = z.object({
  classroomId: z.string().min(1, "Pilih Rombel penempatan terlebih dahulu"),
  fundingType: z.enum(["BOP_GRATIS", "MANDIRI_BERBAYAR"]),
  email: z.string().email("Format email akun tidak valid").optional().or(z.literal("")),
  nisn: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{10}$/.test(v), "NISN harus 10 digit angka"),
  initialPassword: z.string().min(6, "Password awal minimal 6 karakter").optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = convertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data konversi tidak valid." },
      { status: 400 },
    );
  }

  const [app, classroom] = await Promise.all([
    prisma.ppdbApplication.findUnique({ where: { id } }),
    prisma.classroom.findUnique({
      where: { id: parsed.data.classroomId },
      include: { program: true, academicYear: true },
    }),
  ]);

  if (!app) {
    return NextResponse.json(
      { error: "Data pendaftar PPDB tidak ditemukan." },
      { status: 404 },
    );
  }
  if (app.convertedStudentId) {
    return NextResponse.json(
      { error: "Pendaftar ini sudah dikonversi menjadi Warga Belajar Aktif." },
      { status: 409 },
    );
  }
  if (!classroom) {
    return NextResponse.json(
      { error: "Rombel tujuan tidak ditemukan." },
      { status: 404 },
    );
  }

  const dupNik = await prisma.studentProfile.findUnique({
    where: { nik: app.nik },
    select: { id: true },
  });
  if (dupNik) {
    return NextResponse.json(
      { error: `NIK ${app.nik} sudah terdaftar pada warga belajar aktif lain.` },
      { status: 409 },
    );
  }

  // Resolve unique login email
  const baseEmail = (
    parsed.data.email ||
    app.email ||
    `${app.regCode.toLowerCase()}@warga.pkbm.id`
  )
    .toLowerCase()
    .trim();

  const existingUser = await prisma.user.findUnique({
    where: { email: baseEmail },
    select: { id: true },
  });
  const finalEmail = existingUser
    ? `${app.regCode.toLowerCase()}.${Date.now().toString().slice(-3)}@warga.pkbm.id`
    : baseEmail;

  // Resolve unique 10-digit NISN (use applicant's NISN or generate temporary unique 10-digit code)
  let finalNisn = parsed.data.nisn || app.nisn || "";
  if (finalNisn) {
    const dupNisn = await prisma.studentProfile.findUnique({
      where: { nisn: finalNisn },
      select: { id: true },
    });
    if (dupNisn) {
      return NextResponse.json(
        { error: `NISN ${finalNisn} sudah terdaftar pada warga belajar lain.` },
        { status: 409 },
      );
    }
  } else {
    finalNisn = `99${String(Date.now()).slice(-8)}`;
  }

  const initialPassword = parsed.data.initialPassword || "pkbm123";
  const passwordHash = hashPassword(initialPassword);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: finalEmail,
        name: app.fullName,
        passwordHash,
        role: "WARGA_BELAJAR",
        phone: app.phone,
        isActive: true,
      },
    });

    const student = await tx.studentProfile.create({
      data: {
        userId: user.id,
        nisn: finalNisn,
        nik: app.nik,
        birthPlace: app.birthPlace,
        birthDate: app.birthDate,
        motherName: app.motherName,
        address: app.address,
        fundingType: parsed.data.fundingType,
        status: "AKTIF",
      },
    });

    await tx.enrollment.create({
      data: {
        studentId: student.id,
        classroomId: classroom.id,
        status: "AKTIF",
      },
    });

    // Create initial billing record according to funding track (BOP Gratis vs Mandiri)
    if (parsed.data.fundingType === "BOP_GRATIS") {
      await tx.invoice.create({
        data: {
          studentId: student.id,
          title: `Biaya Pendidikan ${classroom.academicYear.name} (${classroom.academicYear.semester})`,
          period: `${classroom.academicYear.name}-${classroom.academicYear.semester}`,
          amount: 0,
          status: "WAIVED_BOP",
          proofNote: "Bebas biaya — Penerima Subsidi BOP Kesetaraan",
        },
      });
    } else {
      await tx.invoice.create({
        data: {
          studentId: student.id,
          title: `Biaya Pendaftaran ${classroom.program.name}`,
          period: `${classroom.academicYear.name}-DAFTAR`,
          amount: classroom.program.registrationFee,
          status: "UNPAID",
        },
      });
    }

    await tx.ppdbApplication.update({
      where: { id: app.id },
      data: {
        status: "DITERIMA",
        convertedStudentId: student.id,
        convertedAt: new Date(),
        reviewNotes: `Diterima resmi di ${classroom.name} (${
          parsed.data.fundingType === "BOP_GRATIS" ? "Subsidi BOP Gratis" : "Mandiri"
        }). Akun LMS aktif: ${finalEmail}`,
      },
    });

    return { user, student };
  });

  return NextResponse.json(
    {
      ok: true,
      studentId: result.student.id,
      credentials: {
        email: finalEmail,
        initialPassword,
        nisn: finalNisn,
        classroomName: classroom.name,
        fundingType: parsed.data.fundingType,
      },
    },
    { status: 201 },
  );
}
