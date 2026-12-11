import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  deletePrivateFile,
  getPpdbDocLabel,
  isValidPpdbDocType,
  savePrivateFile,
} from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rl = checkRateLimit({
    key: `ppdb-revise:${getClientIp(request)}`,
    limit: 12,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan unggah revisi. Tunggu sebentar." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let newFileKey: string | null = null;
  try {
    const formData = await request.formData();
    const regCode = String(formData.get("regCode") ?? "")
      .trim()
      .toUpperCase();
    const birthDate = String(formData.get("birthDate") ?? "").trim();
    const docType = String(formData.get("docType") ?? "")
      .trim()
      .toUpperCase();
    const fileVal = formData.get("file");

    if (!regCode || !birthDate) {
      return NextResponse.json(
        { error: "Nomor pendaftaran dan tanggal lahir wajib diisi." },
        { status: 400 },
      );
    }

    if (!isValidPpdbDocType(docType)) {
      return NextResponse.json(
        { error: "Jenis berkas tidak dikenali." },
        { status: 400 },
      );
    }

    if (!(fileVal instanceof File) || fileVal.size === 0) {
      return NextResponse.json(
        { error: "Pilih berkas gambar/PDF yang ingin diunggah." },
        { status: 400 },
      );
    }

    const application = await prisma.ppdbApplication.findFirst({
      where: { regCode, birthDate },
      include: { documents: true },
    });

    if (!application) {
      return NextResponse.json(
        { error: "Data pendaftaran tidak cocok. Periksa nomor & tanggal lahir." },
        { status: 404 },
      );
    }

    if (
      application.status !== "PERLU_PERBAIKAN" &&
      application.status !== "BARU"
    ) {
      return NextResponse.json(
        {
          error:
            "Unggah revisi hanya tersedia untuk pendaftaran berstatus Perlu Perbaikan atau Baru.",
        },
        { status: 400 },
      );
    }

    const existingDoc = application.documents.find((d) => d.docType === docType);
    if (existingDoc && existingDoc.status === "VALID") {
      return NextResponse.json(
        { error: "Berkas ini sudah dinyatakan Valid oleh Operator PKBM." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await fileVal.arrayBuffer());
    const saved = await savePrivateFile({
      folder: `ppdb/${application.regCode}`,
      originalName: fileVal.name,
      mimeType: fileVal.type || "application/octet-stream",
      buffer,
    });
    newFileKey = saved.fileKey;

    const upserted = await prisma.ppdbDocument.upsert({
      where: {
        applicationId_docType: {
          applicationId: application.id,
          docType,
        },
      },
      update: {
        fileKey: saved.fileKey,
        fileName: fileVal.name,
        mimeType: fileVal.type,
        sizeBytes: saved.sizeBytes,
        status: "PENDING",
        reviewNote: "Berkas perbaikan diunggah ulang oleh pendaftar.",
      },
      create: {
        applicationId: application.id,
        docType,
        fileKey: saved.fileKey,
        fileName: fileVal.name,
        mimeType: fileVal.type,
        sizeBytes: saved.sizeBytes,
        status: "PENDING",
        reviewNote: "Berkas susulan diunggah oleh pendaftar.",
      },
    });

    // Clean up replaced private file
    if (existingDoc && existingDoc.fileKey !== saved.fileKey) {
      await deletePrivateFile(existingDoc.fileKey);
    }

    // Recalculate summary & check if any doc still needs revision
    const refreshedDocs = await prisma.ppdbDocument.findMany({
      where: { applicationId: application.id },
    });
    const stillNeedsRevision = refreshedDocs.some(
      (d) => d.status === "NEEDS_REVISION",
    );

    const updatedSummary = refreshedDocs
      .map((d) => getPpdbDocLabel(d.docType))
      .join(", ");

    await prisma.ppdbApplication.update({
      where: { id: application.id },
      data: {
        documentsSummary: updatedSummary,
        ...(application.status === "PERLU_PERBAIKAN" && !stillNeedsRevision
          ? {
              status: "BARU",
              reviewNotes:
                "Seluruh berkas perbaikan telah diunggah ulang. Menunggu verifikasi ulang Operator PKBM.",
            }
          : {}),
      },
    });

    return NextResponse.json({
      ok: true,
      document: {
        id: upserted.id,
        docType: upserted.docType,
        fileName: upserted.fileName,
        sizeBytes: upserted.sizeBytes,
        status: upserted.status,
      },
      reopenedForReview:
        application.status === "PERLU_PERBAIKAN" && !stillNeedsRevision,
    });
  } catch (err) {
    if (newFileKey) await deletePrivateFile(newFileKey);
    const message =
      err instanceof Error ? err.message : "Gagal mengunggah berkas perbaikan.";
    return NextResponse.json(
      { error: message },
      { status: message.includes("Format") || message.includes("Ukuran") ? 400 : 500 },
    );
  }
}
