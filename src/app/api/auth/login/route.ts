import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  getRoleHomePath,
  signSessionToken,
  verifyPassword,
  type UserRole,
} from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  resetRateLimitKey,
} from "@/lib/rate-limit";
import { recordAuditLog } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(4, "Password minimal 4 karakter"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid" },
        { status: 400 },
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase().trim();
    const ip = getClientIp(request);
    const rlKey = `login-fail:${ip}:${normalizedEmail}`;

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (
      !user ||
      !user.isActive ||
      !verifyPassword(parsed.data.password, user.passwordHash)
    ) {
      const rl = checkRateLimit({ key: rlKey, limit: 5, windowMs: 60_000 });
      if (!rl.allowed) {
        await recordAuditLog({
          actorName: normalizedEmail,
          actorRole: "GUEST",
          action: "LOGIN_RATE_LIMITED",
          targetType: "Auth",
          summary: `Percobaan login berulang diblokir sementara untuk ${normalizedEmail} (IP ${ip}).`,
        });
        return NextResponse.json(
          {
            error: `Terlalu banyak percobaan kata sandi salah. Coba lagi dalam ${rl.retryAfterSec} detik.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(rl.retryAfterSec) },
          },
        );
      }

      return NextResponse.json(
        { error: "Email atau kata sandi salah." },
        { status: 401 },
      );
    }

    resetRateLimitKey(rlKey);

    const role = user.role as UserRole;
    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role,
      sv: user.sessionVersion,
    });

    const response = NextResponse.json({
      ok: true,
      redirectTo: getRoleHomePath(role),
      user: { id: user.id, name: user.name, email: user.email, role },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan server saat login." },
      { status: 500 },
    );
  }
}
