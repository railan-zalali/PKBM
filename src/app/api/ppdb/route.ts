import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  PPDB_DOC_TYPES,
  deletePrivateFile,
  getPpdbDocLabel,
  savePrivateFile,
} from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const ppdbCreateSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter"),
  nik: z.string().trim().regex(/^\d{16}$/, "NIK harus tepat 16 digit angka"),
  nisn: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^\d{10}$/.test(v),
      "NISN harus 10 digit angka jika diisi",
    ),
  birthPlace: z.string().trim().min(2, "Tempat lahir wajib diisi"),
  birthDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir YYYY-MM-DD"),
  motherName: z
    .string()
    .trim()
    .min(2, "Nama ibu kandung wajib diisi (kebutuhan Dapodik)"),
  phone: z.string().trim().min(9, "Nomor WhatsApp/HP aktif wajib diisi"),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .optional()
    .or(z.literal("")),
  address: z.string().trim().min(8, "Alamat lengkap wajib diisi"),
  guardianName: z.string().trim().optional().or(z.literal("")),
  guardianPhone: z.string().trim().optional().or(z.literal("")),
  occupation: z.string().trim().optional().or(z.literal("")),
  programCode: z.enum(["PAKET_B", "PAKET_C"]),
  entryType: z.enum(["BARU", "PINDAHAN"]),
  fundingRequest: z.enum(["BOP_GRATIS", "MANDIRI_BERBAYAR"]),
  previousSchool: z.string().trim().min(3, "Asal sekolah/ijazah terakhir wajib diisi"),
  documentsSummary: z.string().trim().optional(),
});

async function generateUniqueRegCode(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.ppdbApplication.count();
  for (let offset = 1; offset <= 10; offset++) {
    const candidate = `PPDB-${year}-${String(count + offset).padStart(4, "0")}`;
    const exists = await prisma.ppdbApplication.findUnique({
      where: { regCode: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PPDB-${year}-${suffix}`;
}

export async function POST(request: Request) {
  const rl = checkRateLimit({
    key: `ppdb-submit:${getClientIp(request)}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak pengiriman formulir. Mohon tunggu sebentar." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const savedKeys: string[] = [];
  try {
    // Check if an open PPDB wave exists (when waves are configured)
    const [waveCount, openWave] = await Promise.all([
      prisma.ppdbWave.count(),
      prisma.ppdbWave.findFirst({
        where: { isOpen: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    if (waveCount > 0 && !openWave) {
      return NextResponse.json(
        { error: "Pendaftaran PPDB saat ini sedang ditutup oleh Admin PKBM." },
        { status: 400 },
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    let rawFields: Record<string, unknown> = {};
    const uploadedEntries: Array<{
      docType: string;
      file: File;
    }> = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const textKeys = [
        "fullName",
        "nik",
        "nisn",
        "birthPlace",
        "birthDate",
        "motherName",
        "phone",
        "email",
        "address",
        "guardianName",
        "guardianPhone",
        "occupation",
        "programCode",
        "entryType",
        "fundingRequest",
        "previousSchool",
        "documentsSummary",
      ];
      for (const k of textKeys) {
        const val = formData.get(k);
        if (typeof val === "string") rawFields[k] = val;
      }

      for (const docDef of PPDB_DOC_TYPES) {
        const fileVal = formData.get(`doc_${docDef.code}`);
        if (fileVal instanceof File && fileVal.size > 0) {
          uploadedEntries.push({ docType: docDef.code, file: fileVal });
        }
      }
    } else {
      rawFields = (await request.json()) as Record<string, unknown>;
    }

    const parsed = ppdbCreateSchema.safeParse(rawFields);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.",
        },
        { status: 400 },
      );
    }

    const regCode = await generateUniqueRegCode();

    // Save any uploaded documents into private storage first
    const savedDocs: Array<{
      docType: string;
      fileKey: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    }> = [];

    for (const entry of uploadedEntries) {
      const buffer = Buffer.from(await entry.file.arrayBuffer());
      const saved = await savePrivateFile({
        folder: `ppdb/${regCode}`,
        originalName: entry.file.name,
        mimeType: entry.file.type || "application/octet-stream",
        buffer,
      });
      savedKeys.push(saved.fileKey);
      savedDocs.push({
        docType: entry.docType,
        fileKey: saved.fileKey,
        fileName: entry.file.name,
        mimeType: entry.file.type,
        sizeBytes: saved.sizeBytes,
      });
    }

    const summary =
      savedDocs.length > 0
        ? savedDocs.map((d) => getPpdbDocLabel(d.docType)).join(", ")
        : parsed.data.documentsSummary || "Belum ada berkas terunggah";

    const application = await prisma.ppdbApplication.create({
      data: {
        regCode,
        waveId: openWave?.id ?? null,
        fullName: parsed.data.fullName,
        nik: parsed.data.nik,
        nisn: parsed.data.nisn || null,
        birthPlace: parsed.data.birthPlace,
        birthDate: parsed.data.birthDate,
        motherName: parsed.data.motherName,
        phone: parsed.data.phone,
        email: parsed.data.email || null,
        address: parsed.data.address,
        guardianName: parsed.data.guardianName || null,
        guardianPhone: parsed.data.guardianPhone || null,
        occupation: parsed.data.occupation || null,
        programCode: parsed.data.programCode,
        entryType: parsed.data.entryType,
        fundingRequest: parsed.data.fundingRequest,
        previousSchool: parsed.data.previousSchool,
        documentsSummary: summary,
        status: "BARU",
        reviewNotes:
          "Pendaftaran diterima. Menunggu verifikasi berkas oleh Operator PKBM.",
        documents: {
          create: savedDocs.map((d) => ({
            docType: d.docType,
            fileKey: d.fileKey,
            fileName: d.fileName,
            mimeType: d.mimeType,
            sizeBytes: d.sizeBytes,
            status: "PENDING",
          })),
        },
      },
      include: { documents: true },
    });

    return NextResponse.json({ ok: true, application }, { status: 201 });
  } catch (err) {
    // Cleanup orphaned uploaded files on error
    await Promise.all(savedKeys.map((k) => deletePrivateFile(k)));
    const message =
      err instanceof Error ? err.message : "Gagal menyimpan pendaftaran PPDB.";
    console.error("PPDB create error:", err);
    return NextResponse.json(
      { error: message },
      { status: message.includes("Format") || message.includes("Ukuran") ? 400 : 500 },
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const regCode = searchParams.get("regCode")?.trim().toUpperCase();
  const birthDate = searchParams.get("birthDate")?.trim();

  if (!regCode || !birthDate) {
    return NextResponse.json(
      { error: "Nomor pendaftaran dan tanggal lahir wajib diisi." },
      { status: 400 },
    );
  }

  const application = await prisma.ppdbApplication.findFirst({
    where: { regCode, birthDate },
    select: {
      regCode: true,
      fullName: true,
      programCode: true,
      entryType: true,
      fundingRequest: true,
      status: true,
      reviewNotes: true,
      createdAt: true,
      updatedAt: true,
      documents: {
        select: {
          id: true,
          docType: true,
          fileName: true,
          status: true,
          reviewNote: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!application) {
    return NextResponse.json(
      {
        error:
          "Data pendaftaran tidak ditemukan. Periksa kembali nomor pendaftaran dan tanggal lahir.",
      },
      { status: 404 },
    );
  }

  return NextResponse.json({ ok: true, application });
}
