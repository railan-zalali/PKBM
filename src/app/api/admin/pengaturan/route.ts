import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { requireAdminApi } from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/audit";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("resetPassword"),
    userId: z.string().min(1),
    newPassword: z.string().min(6, "Kata sandi baru minimal 6 karakter"),
  }),
  z.object({
    action: z.literal("toggleActive"),
    userId: z.string().min(1),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal("createStaff"),
    name: z.string().trim().min(3, "Nama minimal 3 karakter"),
    email: z.string().trim().email("Format email tidak valid"),
    phone: z.string().trim().optional(),
  role: z.enum(["ADMIN", "KEPALA_PKBM"]),
    password: z.string().min(6, "Kata sandi minimal 6 karakter"),
  }),
  z.object({
    action: z.literal("resolveCorrection"),
    auditLogId: z.string().min(1),
  }),
]);

export async function POST(request: Request) {
  const { session, error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input pengaturan tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.action === "resetPassword") {
    const target = await prisma.user.findUnique({ where: { id: data.userId } });
    if (!target) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: target.id },
      data: {
        passwordHash: hashPassword(data.newPassword),
        sessionVersion: { increment: 1 },
      },
    });

    await recordAuditLog({
      actorId: session.userId,
      actorName: session.name,
      actorRole: session.role,
      action: "USER_PASSWORD_RESET",
      targetType: "User",
      targetId: target.id,
      summary: `Mereset kata sandi akun ${target.name} (${target.email}).`,
    });

    return NextResponse.json({ ok: true });
  }

  if (data.action === "toggleActive") {
    if (data.userId === session.userId && !data.isActive) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun Admin Anda sendiri." },
        { status: 400 },
      );
    }

    const target = await prisma.user.findUnique({ where: { id: data.userId } });
    if (!target) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: target.id },
      data: {
        isActive: data.isActive,
        ...(!data.isActive ? { sessionVersion: { increment: 1 } } : {}),
      },
    });

    await recordAuditLog({
      actorId: session.userId,
      actorName: session.name,
      actorRole: session.role,
      action: "USER_STATUS_CHANGED",
      targetType: "User",
      targetId: target.id,
      summary: `${data.isActive ? "Mengaktifkan" : "Menonaktifkan"} akun ${target.name} (${target.email}).`,
    });

    return NextResponse.json({ ok: true });
  }

  if (data.action === "resolveCorrection") {
    await prisma.auditLog.update({
      where: { id: data.auditLogId },
      data: { isResolved: true },
    });
    return NextResponse.json({ ok: true });
  }

  // createStaff
  const email = data.email.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json(
      { error: `Email ${email} sudah terdaftar.` },
      { status: 409 },
    );
  }

  const created = await prisma.user.create({
    data: {
      name: data.name,
      email,
      phone: data.phone || null,
      role: data.role,
      passwordHash: hashPassword(data.password),
      isActive: true,
    },
  });

  await recordAuditLog({
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role,
    action: "STAFF_CREATED",
    targetType: "User",
    targetId: created.id,
    summary: `Menambahkan akun ${data.role} baru: ${created.name} (${created.email}).`,
  });

  return NextResponse.json({ ok: true, user: { id: created.id, email: created.email } }, { status: 201 });
}
