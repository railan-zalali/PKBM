import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { requireAdminApi } from "@/lib/admin-auth";

const tutorCreateSchema = z.object({
  name: z.string().trim().min(3, "Nama tutor minimal 3 karakter"),
  email: z.string().trim().email("Format email tidak valid"),
  phone: z.string().trim().optional(),
  password: z.string().min(6, "Kata sandi minimal 6 karakter").default("pkbm123"),
  nuptk: z.string().trim().optional(),
  education: z.string().trim().min(3, "Pendidikan terakhir wajib diisi"),
  specialization: z.string().trim().min(3, "Spesialisasi mapel wajib diisi"),
  bio: z.string().trim().min(5, "Profil singkat wajib diisi"),
});

const tutorUpdateSchema = z.object({
  tutorId: z.string().min(1),
  name: z.string().trim().min(3),
  phone: z.string().trim().optional(),
  nuptk: z.string().trim().optional(),
  education: z.string().trim().min(3),
  specialization: z.string().trim().min(3),
  bio: z.string().trim().min(5),
  isActive: z.boolean().optional(),
});

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = tutorCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tutor tidak valid." },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) {
    return NextResponse.json(
      { error: `Email ${email} sudah terdaftar.` },
      { status: 409 },
    );
  }

  const tutor = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        passwordHash: hashPassword(parsed.data.password),
        role: "TUTOR",
        isActive: true,
      },
    });
    return tx.tutorProfile.create({
      data: {
        userId: user.id,
        nuptk: parsed.data.nuptk || null,
        education: parsed.data.education,
        specialization: parsed.data.specialization,
        bio: parsed.data.bio,
      },
      include: { user: true },
    });
  });

  return NextResponse.json({ ok: true, tutor }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = tutorUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pembaruan tutor tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.tutorProfile.findUnique({
    where: { id: parsed.data.tutorId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Tutor tidak ditemukan." }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.userId },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        ...(parsed.data.isActive !== undefined
          ? {
              isActive: parsed.data.isActive,
              ...(!parsed.data.isActive
                ? { sessionVersion: { increment: 1 } }
                : {}),
            }
          : {}),
      },
    });
    return tx.tutorProfile.update({
      where: { id: existing.id },
      data: {
        nuptk: parsed.data.nuptk || null,
        education: parsed.data.education,
        specialization: parsed.data.specialization,
        bio: parsed.data.bio,
      },
      include: { user: true },
    });
  });

  return NextResponse.json({ ok: true, tutor: updated });
}
