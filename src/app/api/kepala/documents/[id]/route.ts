import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const approveSchema = z.object({
  status: z.enum(["VALID", "REVOKED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || session.role !== "KEPALA_PKBM") {
    return NextResponse.json(
      { error: "Hanya Kepala PKBM yang berwenang mengesahkan dokumen." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Status tidak valid." }, { status: 400 });
  }

  const now = new Date();

  // Batch approval for all PENDING_APPROVAL documents (PRD §4.6 #4)
  if (id === "batch" && parsed.data.status === "VALID") {
    const pending = await prisma.digitalDocument.findMany({
      where: { status: "PENDING_APPROVAL" },
      select: { id: true },
    });
    const ids = pending.map((d) => d.id);

    if (ids.length > 0) {
      await prisma.$transaction([
        prisma.digitalDocument.updateMany({
          where: { id: { in: ids } },
          data: {
            status: "VALID",
            approvedBy: session.name,
            approvedAt: now,
          },
        }),
        prisma.reportCard.updateMany({
          where: { digitalDocumentId: { in: ids } },
          data: { status: "APPROVED" },
        }),
      ]);
      await recordAuditLog({
        actorId: session.userId,
        actorName: session.name,
        actorRole: session.role,
        action: "DOC_BATCH_APPROVED",
        targetType: "DigitalDocument",
        summary: `Mengesahkan batch ${ids.length} dokumen E-Rapor / Surat Digital QR.`,
      });
    }

    return NextResponse.json({ ok: true, approvedCount: ids.length });
  }

  const existing = await prisma.digitalDocument.findUnique({
    where: { id },
    include: { reportCard: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Dokumen tidak ditemukan." },
      { status: 404 },
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const doc = await tx.digitalDocument.update({
      where: { id },
      data: {
        status: parsed.data.status,
        approvedBy: session.name,
        approvedAt: now,
      },
    });

    if (existing.reportCard) {
      await tx.reportCard.update({
        where: { id: existing.reportCard.id },
        data: {
          status: parsed.data.status === "VALID" ? "APPROVED" : "SUBMITTED",
        },
      });
    }
    return doc;
  });

  await recordAuditLog({
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role,
    action: parsed.data.status === "VALID" ? "DOC_APPROVED" : "DOC_REVOKED",
    targetType: "DigitalDocument",
    targetId: updated.verifyCode,
    summary: `${parsed.data.status === "VALID" ? "Mengesahkan" : "Mencabut"} dokumen ${updated.verifyCode} (${updated.title} — ${updated.recipientName}).`,
  });

  return NextResponse.json({ ok: true, document: updated });
}
