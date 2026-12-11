import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  readPrivateFile,
  sanitizeDispositionFilename,
  verifyFileAccessToken,
} from "@/lib/storage";

function guessContentType(fileKey: string): string {
  const lower = fileKey.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const { key } = await context.params;
  if (!key || key.length === 0 || key.some((seg) => seg === ".." || seg === ".")) {
    return NextResponse.json({ error: "Kunci berkas tidak valid." }, { status: 400 });
  }

  const fileKey = key.join("/");
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  // Authorize either via valid short-lived signed token OR authenticated Admin/Kepala PKBM session
  let authorized = verifyFileAccessToken(token, fileKey);
  if (!authorized) {
    const session = await getSession();
    if (session && (session.role === "ADMIN" || session.role === "KEPALA_PKBM")) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json(
      { error: "Akses berkas privat ditolak atau tautan sudah kedaluwarsa." },
      { status: 403 },
    );
  }

  const buffer = await readPrivateFile(fileKey);
  if (!buffer) {
    return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": guessContentType(fileKey),
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
      "Content-Disposition": `inline; filename="${sanitizeDispositionFilename(key[key.length - 1] ?? "berkas")}"`,
    },
  });
}
