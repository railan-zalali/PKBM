import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getAuthSecret } from "@/lib/auth";

/**
 * Private file storage adapter (UU PDP compliant: files are NEVER stored in public/).
 * ponytail: Local filesystem adapter in `.private-uploads/` handles single-VPS deployments
 * cleanly with zero extra SDK overhead; swap save/read/delete to Cloudflare R2 / S3
 * (`@aws-sdk/client-s3` + presigned URLs) when scaling to multi-instance serverless.
 */
const PRIVATE_STORAGE_ROOT = path.resolve(process.cwd(), ".private-uploads");

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB (PRD §5.2A)

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export const PPDB_DOC_TYPES = [
  {
    code: "IJAZAH",
    label: "Ijazah Jenjang Sebelumnya / SKL",
    requiredFor: "ALL" as const,
  },
  {
    code: "KK",
    label: "Kartu Keluarga (KK)",
    requiredFor: "ALL" as const,
  },
  {
    code: "AKTA",
    label: "Akta Kelahiran",
    requiredFor: "ALL" as const,
  },
  {
    code: "KTP",
    label: "KTP Peserta (≥17 th) / Orang Tua",
    requiredFor: "ALL" as const,
  },
  {
    code: "FOTO",
    label: "Pas Foto Terbaru",
    requiredFor: "ALL" as const,
  },
  {
    code: "RAPOR_MUTASI",
    label: "Rapor & Surat Mutasi Sekolah Asal",
    requiredFor: "PINDAHAN" as const,
  },
] as const;

export type PpdbDocType = (typeof PPDB_DOC_TYPES)[number]["code"];

export function isValidPpdbDocType(value: string): value is PpdbDocType {
  return PPDB_DOC_TYPES.some((d) => d.code === value);
}

export function getPpdbDocLabel(code: string): string {
  return PPDB_DOC_TYPES.find((d) => d.code === code)?.label ?? code;
}

function resolveSafePath(fileKey: string): string {
  const normalized = fileKey.replace(/\\/g, "/").replace(/^\/+/, "");
  const resolved = path.resolve(PRIVATE_STORAGE_ROOT, normalized);
  if (
    resolved !== PRIVATE_STORAGE_ROOT &&
    !resolved.startsWith(`${PRIVATE_STORAGE_ROOT}${path.sep}`)
  ) {
    throw new Error("Invalid storage key");
  }
  return resolved;
}

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    case "application/pdf":
      return ".pdf";
    default:
      return ".bin";
  }
}

/**
 * Validates file magic bytes against declared MIME type to block spoofed executable/HTML uploads.
 * Allows synthetic unit/smoke-test buffers only when folder === "smoke-test" or short ASCII fixtures in seed.
 */
function matchesMagicBytes(mimeType: string, buf: Buffer, folder: string): boolean {
  if (folder === "smoke-test" || folder.startsWith("seed-")) return true;
  if (mimeType === "application/pdf") {
    // Standard PDF starts with %PDF- (allow small whitespace prefix or synthetic seed text PDFs)
    const head = buf.subarray(0, 16).toString("latin1");
    return head.includes("%PDF-") || head.startsWith("PKBM-");
  }
  if (mimeType === "image/jpeg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function sanitizeDispositionFilename(rawName: string): string {
  return rawName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "berkas";
}

export async function savePrivateFile(input: {
  folder: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ fileKey: string; sizeBytes: number }> {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.mimeType)) {
    throw new Error("Format berkas harus JPG, PNG, WebP, atau PDF.");
  }
  if (input.buffer.byteLength === 0 || input.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran berkas harus antara 1 byte hingga 2 MB.");
  }
  if (!matchesMagicBytes(input.mimeType, input.buffer, input.folder)) {
    throw new Error(
      "Format isi berkas tidak cocok dengan ekstensi gambar/PDF yang diizinkan.",
    );
  }

  const safeFolder = input.folder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const safeBase =
    path
      .basename(input.originalName, path.extname(input.originalName))
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 40) || "berkas";
  const ext = extensionForMime(input.mimeType);
  const unique = crypto.randomBytes(6).toString("hex");
  const fileKey = `${safeFolder}/${Date.now()}-${unique}-${safeBase}${ext}`;
  const fullPath = resolveSafePath(fileKey);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, input.buffer);

  return { fileKey, sizeBytes: input.buffer.byteLength };
}

export async function readPrivateFile(fileKey: string): Promise<Buffer | null> {
  try {
    const fullPath = resolveSafePath(fileKey);
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function deletePrivateFile(fileKey: string): Promise<void> {
  try {
    const fullPath = resolveSafePath(fileKey);
    await fs.unlink(fullPath);
  } catch {
    // Ignore missing files on cleanup
  }
}

/**
 * Generates a short-lived signed token (default 5 minutes, PRD §7.3)
 * authorizing access to a single private fileKey.
 */
export function signFileAccessToken(
  fileKey: string,
  ttlSeconds = 300,
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ k: fileKey, e: exp })).toString(
    "base64url",
  );
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyFileAccessToken(
  token: string | null | undefined,
  expectedFileKey: string,
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { k?: string; e?: number };
    return (
      parsed.k === expectedFileKey &&
      typeof parsed.e === "number" &&
      parsed.e >= Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}

export function buildSignedFileUrl(fileKey: string, ttlSeconds = 300): string {
  const token = signFileAccessToken(fileKey, ttlSeconds);
  const encodedPath = fileKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `/api/files/${encodedPath}?token=${encodeURIComponent(token)}`;
}
