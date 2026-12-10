import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const updateSchema = z.object({
  status: z
    .enum(["BARU", "PERLU_PERBAIKAN", "TERVERIFIKASI", "DITERIMA", "DITOLAK"])
    .optional(),
  reviewNotes: z.string().max(600).optional(),
  documentReview: z
    .object({
      documentId: z.string().min(1),
      status: z.enum(["PENDING", "VALID", "NEEDS_REVISION"]),
      reviewNote: z.string().max(300).optional(),
    })
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.ppdbApplication.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "Data pendaftaran PPDB tidak ditemukan." },
      { status: 404 },
    );
  }

  if (parsed.data.documentReview) {
    const { documentId, status, reviewNote } = parsed.data.documentReview;
    const doc = await prisma.ppdbDocument.findFirst({
      where: { id: documentId, applicationId: id },
    });
    if (!doc) {
      return NextResponse.json(
        { error: "Berkas tidak ditemukan pada pendaftar ini." },
        { status: 404 },
      );
    }
    await prisma.ppdbDocument.update({
      where: { id: documentId },
      data: { status, reviewNote: reviewNote ?? null },
    });

    // Automatically flag application as PERLU_PERBAIKAN when any document needs revision
    if (status === "NEEDS_REVISION" && existing.status !== "DITERIMA") {
      await prisma.ppdbApplication.update({
        where: { id },
        data: {
          status: "PERLU_PERBAIKAN",
          reviewNotes:
            reviewNote ||
            "Ada berkas yang perlu diunggah ulang. Silakan buka halaman Lacak Status PPDB.",
        },
      });
    }
  }

  if (parsed.data.status || parsed.data.reviewNotes !== undefined) {
    await prisma.ppdbApplication.update({
      where: { id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.reviewNotes !== undefined
          ? { reviewNotes: parsed.data.reviewNotes }
          : {}),
      },
    });
  }

  const updated = await prisma.ppdbApplication.findUnique({
    where: { id },
    include: { documents: true },
  });

  return NextResponse.json({ ok: true, application: updated });
}
