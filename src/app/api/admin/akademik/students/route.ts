import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { requireAdminApi } from "@/lib/admin-auth";

const studentCreateSchema = z.object({
  name: z.string().trim().min(3, "Nama warga belajar minimal 3 karakter"),
  email: z.string().trim().email("Format email tidak valid"),
  phone: z.string().trim().optional(),
  password: z.string().min(6, "Kata sandi minimal 6 karakter").default("pkbm123"),
  nisn: z.string().trim().regex(/^\d{10}$/, "NISN harus tepat 10 digit angka"),
  nik: z.string().trim().regex(/^\d{16}$/, "NIK harus tepat 16 digit angka"),
  birthPlace: z.string().trim().min(2),
  birthDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  motherName: z.string().trim().min(2, "Nama Ibu Kandung wajib diisi"),
  address: z.string().trim().min(5),
  fundingType: z.enum(["BOP_GRATIS", "MANDIRI_BERBAYAR"]),
  classroomId: z.string().optional(),
});

const studentUpdateSchema = z.object({
  studentId: z.string().min(1),
  name: z.string().trim().min(3),
  phone: z.string().trim().optional(),
  nisn: z.string().trim().regex(/^\d{10}$/, "NISN harus tepat 10 digit angka"),
  nik: z.string().trim().regex(/^\d{16}$/, "NIK harus tepat 16 digit angka"),
  birthPlace: z.string().trim().min(2),
  birthDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  motherName: z.string().trim().min(2),
  address: z.string().trim().min(5),
  fundingType: z.enum(["BOP_GRATIS", "MANDIRI_BERBAYAR"]),
  status: z.enum(["AKTIF", "MUTASI", "LULUS"]),
});

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = studentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data warga belajar tidak valid." },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const [dupUser, dupNisn, dupNik] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.studentProfile.findUnique({
      where: { nisn: parsed.data.nisn },
      select: { id: true },
    }),
    prisma.studentProfile.findUnique({
      where: { nik: parsed.data.nik },
      select: { id: true },
    }),
  ]);
  if (dupUser) {
    return NextResponse.json(
      { error: `Email ${email} sudah terdaftar.` },
      { status: 409 },
    );
  }
  if (dupNisn) {
    return NextResponse.json(
      { error: `NISN ${parsed.data.nisn} sudah terdaftar.` },
      { status: 409 },
    );
  }
  if (dupNik) {
    return NextResponse.json(
      { error: `NIK ${parsed.data.nik} sudah terdaftar pada warga belajar lain.` },
      { status: 409 },
    );
  }

  const student = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        passwordHash: hashPassword(parsed.data.password),
        role: "WARGA_BELAJAR",
        isActive: true,
      },
    });
    const profile = await tx.studentProfile.create({
      data: {
        userId: user.id,
        nisn: parsed.data.nisn,
        nik: parsed.data.nik,
        birthPlace: parsed.data.birthPlace,
        birthDate: parsed.data.birthDate,
        motherName: parsed.data.motherName,
        address: parsed.data.address,
        fundingType: parsed.data.fundingType,
        status: "AKTIF",
      },
    });
    if (parsed.data.classroomId) {
      await tx.enrollment.create({
        data: {
          studentId: profile.id,
          classroomId: parsed.data.classroomId,
          status: "AKTIF",
        },
      });
    }
    return profile;
  });

  return NextResponse.json({ ok: true, student }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = studentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data pembaruan warga belajar tidak valid.",
      },
      { status: 400 },
    );
  }

  const existing = await prisma.studentProfile.findUnique({
    where: { id: parsed.data.studentId },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Warga belajar tidak ditemukan." },
      { status: 404 },
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone || null,
          isActive: parsed.data.status === "AKTIF",
          ...(parsed.data.status !== "AKTIF"
            ? { sessionVersion: { increment: 1 } }
            : {}),
        },
      });
      return tx.studentProfile.update({
        where: { id: existing.id },
        data: {
          nisn: parsed.data.nisn,
          nik: parsed.data.nik,
          birthPlace: parsed.data.birthPlace,
          birthDate: parsed.data.birthDate,
          motherName: parsed.data.motherName,
          address: parsed.data.address,
          fundingType: parsed.data.fundingType,
          status: parsed.data.status,
        },
      });
    });

    return NextResponse.json({ ok: true, student: updated });
  } catch {
    return NextResponse.json(
      { error: "NISN atau NIK sudah dipakai warga belajar lain." },
      { status: 409 },
    );
  }
}
