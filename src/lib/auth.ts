import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export type UserRole = "WARGA_BELAJAR" | "TUTOR" | "ADMIN" | "KEPALA_PKBM";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  sv?: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = "pkbm_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const DEV_FALLBACK_SECRET =
  "pkbm-tunas-mandiri-dev-secret-change-in-production-2026";

export function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    if (
      process.env.NODE_ENV === "production" &&
      configured === DEV_FALLBACK_SECRET
    ) {
      throw new Error(
        "FATAL: AUTH_SECRET tidak boleh memakai nilai default development di lingkungan production.",
      );
    }
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: AUTH_SECRET (minimal 16 karakter) wajib disetel di lingkungan production.",
    );
  }
  return DEV_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(
  payload: Omit<SessionPayload, "exp">,
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    sv: payload.sv ?? 1,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString(
    "base64url",
  );
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (!parsed.userId || !parsed.role || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Verifies the session cookie AND checks live database `isActive` + `sessionVersion`
 * so deactivated users or reset passwords lose access immediately (SEC-01).
 */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const verified = verifySessionToken(token);
  if (!verified) return null;

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: verified.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        sessionVersion: true,
      },
    });

    if (!dbUser || !dbUser.isActive) {
      return null;
    }

    const tokenSv = verified.sv ?? 1;
    if (dbUser.sessionVersion !== tokenSv) {
      return null;
    }

    return {
      userId: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role as UserRole,
      sv: dbUser.sessionVersion,
      exp: verified.exp,
    };
  } catch {
    return null;
  }
}

/**
 * Resolves the public origin for absolute QR Code URLs so mobile cameras open web links directly.
 */
export async function getRequestOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    const proto =
      h.get("x-forwarded-proto") ||
      (host?.includes("localhost") || host?.startsWith("127.") ? "http" : "https");
    if (host) return `${proto}://${host}`;
  } catch {
    // Fallback outside request scope
  }
  return "http://localhost:3000";
}

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case "WARGA_BELAJAR":
      return "/siswa";
    case "TUTOR":
      return "/tutor";
    case "ADMIN":
      return "/admin";
    case "KEPALA_PKBM":
      return "/kepala";
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "WARGA_BELAJAR":
      return "Warga Belajar";
    case "TUTOR":
      return "Tutor";
    case "ADMIN":
      return "Admin / Operator PKBM";
    case "KEPALA_PKBM":
      return "Kepala PKBM";
  }
}
