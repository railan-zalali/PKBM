import { NextResponse } from "next/server";
import { getSession, type SessionPayload } from "@/lib/auth";

export async function requireAdminApi(): Promise<
  { session: SessionPayload; error: null } | { session: null; error: NextResponse }
> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return {
      session: null,
      error: NextResponse.json(
        { error: "Akses ditolak. Khusus Admin / Operator PKBM." },
        { status: 403 },
      ),
    };
  }
  return { session, error: null };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 70);
}
