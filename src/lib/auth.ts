import crypto from "node:crypto";
import { cookies } from "next/headers";

export type UserRole = "WARGA_BELAJAR" | "TUTOR" | "ADMIN" | "KEPALA_PKBM";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

export const SESSION_COOKIE_NAME = "pkbm_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    "pkbm-tunas-mandiri-dev-secret-change-in-production-2026"
  );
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
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString(
    "base64url",
  );
  const sig = crypto
    .createHmac("sha256", getSecret())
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
    .createHmac("sha256", getSecret())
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

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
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
