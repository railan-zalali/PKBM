import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  getSession,
  hashPassword,
  signSessionToken,
  verifyPassword,
  type UserRole,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("changePassword"),
    currentPassword: z.string().min(1, "Kata sandi lama wajib diisi"),
    newPassword: z.string().min(6, "Kata sandi baru minimal 6 karakter"),
  }),
  z.object({
    action: z.literal("updateProfile"),
    phone: z.string().trim().max(25).optional(),
    address: z.string().trim().min(5).max(300).optional(),
    education: z.string().trim().min(3).max(150).optional(),
    specialization: z.string().trim().min(3).max(150).optional(),
    bio: z.string().trim().min(5).max(500).optional(),
  }),
  z.object({
    action: z.literal("requestDapodikCorrection"),
    message: z
      .string()
      .trim()
      .min(8, "Jelaskan koreksi biodata minimal 8 karakter")
      .max(500),
  }),
]);

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || !user.isActive) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  const data = parsed.data;

  if (data.action === "changePassword") {
    if (!verifyPassword(data.currentPassword, user.passwordHash)) {
      return NextResponse.json(
        { error: "Kata sandi lama tidak sesuai." },
        { status: 400 },
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashPassword(data.newPassword),
        sessionVersion: { increment: 1 },
      },
    });

    await recordAuditLog({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "SELF_PASSWORD_CHANGED",
      targetType: "User",
      targetId: user.id,
      summary: `${user.name} memperbarui kata sandi akun secara mandiri.`,
    });

    const refreshedToken = signSessionToken({
      userId: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      role: updatedUser.role as UserRole,
      sv: updatedUser.sessionVersion,
    });

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, refreshedToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  }

  if (data.action === "requestDapodikCorrection") {
    await recordAuditLog({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "PROFILE_CORRECTION_REQ",
      targetType: "StudentProfile",
      targetId: user.id,
      summary: `Pengajuan Koreksi Biodata Dapodik dari ${user.name}: "${data.message}"`,
    });

    return NextResponse.json({ ok: true });
  }

  // updateProfile (non-locked fields only!)
  await prisma.user.update({
    where: { id: user.id },
    data: { phone: data.phone || null },
  });

  if (user.role === "WARGA_BELAJAR" && data.address) {
    await prisma.studentProfile.updateMany({
      where: { userId: user.id },
      data: { address: data.address },
    });
  }

  if (user.role === "TUTOR") {
    await prisma.tutorProfile.updateMany({
      where: { userId: user.id },
      data: {
        ...(data.education ? { education: data.education } : {}),
        ...(data.specialization ? { specialization: data.specialization } : {}),
        ...(data.bio ? { bio: data.bio } : {}),
      },
    });
  }

  return NextResponse.json({ ok: true });
}
