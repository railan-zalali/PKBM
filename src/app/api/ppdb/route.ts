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
  programCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{3,20}$/, "Program pendidikan tidak valid"),
  entryType: z.enum(["BARU", "PINDAHAN"]),
  fundingRequest: z.enum(["BOP_GRATIS", "MANDIRI_BERBAYAR"]),
  previousSchool: z.string().trim().min(3, "Asal sekolah/ijazah terakhir wajib diisi"),
  documentsSummary: z.string().trim().optional(),
});

async function generateUniqueRegCode(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.ppdbApplication.count();
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  const candidate = `PPDB-${year}-${String(count + 1).padStart(4, "0")}-${rand}`;
  const exists = await prisma.ppdbApplication.findUnique({
    where: { regCode: candidate },
    select: { id: true },
  });
  if (!exists) return candidate;
  return `PPDB-${year}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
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
    // Check if an open PPDB wave exists & enforce date window + quota
    const [waveCount, openWaves] = await Promise.all([
      prisma.ppdbWave.count(),
      prisma.ppdbWave.findMany({
        where: { isOpen: true },
        include: { _count: { select: { applications: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const todayIso = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Jakarta",
    });

    const eligibleWave =
      openWaves.find(
        (w) =>
          todayIso >= w.startDate &&
          todayIso <= w.endDate &&
          w._count.applications < w.quota,
      ) ??
      openWaves.find((w) => w._count.applications < w.quota) ??
      null;

    if (waveCount > 0 && !eligibleWave) {
      const quotaFull = openWaves.length > 0 && openWaves.every((w) => w._count.applications >= w.quota);
      return NextResponse.json(
        {
          error: quotaFull
            ? "Kuota gelombang pendaftaran PPDB saat ini sudah penuh. Hubungi Admin PKBM."
            : "Pendaftaran PPDB saat ini sedang ditutup oleh Admin PKBM.",
        },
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

    // Validate against active Program table (supports extensible PAKET_A / VOKASI etc.)
    const activeProgram = await prisma.program.findFirst({
      where: { code: parsed.data.programCode, isActive: true },
      select: { id: true, code: true },
    });
    if (!activeProgram) {
      return NextResponse.json(
        { error: "Program pendidikan yang dipilih tidak ditemukan atau tidak aktif." },
        { status: 400 },
      );
    }

    // Prevent duplicate active PPDB application or active student with same NIK
    const [existingActiveApp, existingStudent] = await Promise.all([
      prisma.ppdbApplication.findFirst({
        where: {
          nik: parsed.data.nik,
          status: { in: ["BARU", "PERLU_PERBAIKAN", "TERVERIFIKASI", "DITERIMA"] },
        },
        select: { regCode: true },
      }),
      prisma.studentProfile.findUnique({
        where: { nik: parsed.data.nik },
        select: { id: true },
      }),
    ]);

    if (existingStudent) {
      return NextResponse.json(
        {
          error:
            "NIK ini sudah terdaftar sebagai Warga Belajar aktif. Silakan masuk ke Portal LMS atau hubungi Admin PKBM.",
        },
        { status: 409 },
      );
    }
    if (existingActiveApp) {
      return NextResponse.json(
        {
          error:
            "NIK ini sudah memiliki pendaftaran PPDB aktif. Silakan pantau melalui halaman Lacak Status PPDB.",
        },
        { status: 409 },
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
        waveId: eligibleWave?.id ?? null,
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
      select: {
        regCode: true,
        fullName: true,
        birthDate: true,
        programCode: true,
        status: true,
        _count: { select: { documents: true } },
      },
    });

    // UU PDP data minimization: never leak internal fileKey or raw NIK in HTTP response
    return NextResponse.json(
      {
        ok: true,
        application: {
          regCode: application.regCode,
          fullName: application.fullName,
          birthDate: application.birthDate,
          programCode: application.programCode,
          status: application.status,
          uploadedCount: application._count.documents,
        },
      },
      { status: 201 },
    );
  } catch (err) {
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
  const rl = checkRateLimit({
    key: `ppdb-track:${getClientIp(request)}`,
    limit: 15,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan pelacakan. Mohon tunggu sebentar." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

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
