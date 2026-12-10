import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deletePrivateFile, savePrivateFile } from "@/lib/storage";
import { toSafeVideoEmbedUrl } from "@/lib/video";

const patchSchema = z.object({
  title: z.string().trim().min(3).optional(),
  summary: z.string().trim().min(5).optional(),
  content: z.string().trim().min(10).optional(),
  videoUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (v) => v === undefined || !v || toSafeVideoEmbedUrl(v) !== null,
      "Link video harus URL YouTube atau Google Drive yang valid.",
    ),
  estimatedJp: z.coerce.number().int().min(1).max(24).optional(),
  orderIndex: z.coerce.number().int().min(1).optional(),
  isPublished: z
    .preprocess(
      (v) => (v === undefined ? undefined : v === true || v === "true"),
      z.boolean().optional(),
    )
    .optional(),
});

async function findAuthorizedModule(id: string, userId: string, role: string) {
  return prisma.learningModule.findFirst({
    where: {
      id,
      ...(role === "TUTOR"
        ? { teachingAssignment: { tutor: { userId } } }
        : {}),
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await findAuthorizedModule(id, session.userId, session.role);
  if (!existing) {
    return NextResponse.json(
      { error: "Modul tidak ditemukan atau bukan kelas ampuan Anda." },
      { status: 404 },
    );
  }

  let newFileKey: string | null = null;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let raw: Record<string, unknown> = {};
    let attachmentFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      for (const k of [
        "title",
        "summary",
        "content",
        "videoUrl",
        "estimatedJp",
        "orderIndex",
        "isPublished",
      ]) {
        const val = fd.get(k);
        if (typeof val === "string") raw[k] = val;
      }
      const f = fd.get("attachment");
      if (f instanceof File && f.size > 0) attachmentFile = f;
    } else {
      raw = (await request.json()) as Record<string, unknown>;
    }

    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid." },
        { status: 400 },
      );
    }

    let attachmentName = existing.attachmentName;
    let attachmentKey = existing.attachmentKey;

    if (attachmentFile) {
      const buffer = Buffer.from(await attachmentFile.arrayBuffer());
      const saved = await savePrivateFile({
        folder: `modules/${existing.teachingAssignmentId}`,
        originalName: attachmentFile.name,
        mimeType: attachmentFile.type || "application/octet-stream",
        buffer,
      });
      newFileKey = saved.fileKey;
      attachmentName = attachmentFile.name;
      attachmentKey = saved.fileKey;
    }

    const updated = await prisma.learningModule.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.summary !== undefined
          ? { summary: parsed.data.summary }
          : {}),
        ...(parsed.data.content !== undefined
          ? { content: parsed.data.content }
          : {}),
        ...(parsed.data.videoUrl !== undefined
          ? { videoUrl: parsed.data.videoUrl || null }
          : {}),
        ...(parsed.data.estimatedJp !== undefined
          ? { estimatedJp: parsed.data.estimatedJp }
          : {}),
        ...(parsed.data.orderIndex !== undefined
          ? { orderIndex: parsed.data.orderIndex }
          : {}),
        ...(parsed.data.isPublished !== undefined
          ? { isPublished: parsed.data.isPublished }
          : {}),
        attachmentName,
        attachmentKey,
      },
    });

    if (newFileKey && existing.attachmentKey && existing.attachmentKey !== newFileKey) {
      await deletePrivateFile(existing.attachmentKey);
    }

    return NextResponse.json({ ok: true, module: updated });
  } catch (err) {
    if (newFileKey) await deletePrivateFile(newFileKey);
    const msg = err instanceof Error ? err.message : "Gagal memperbarui modul.";
    return NextResponse.json(
      { error: msg },
      { status: msg.includes("Format") || msg.includes("Ukuran") ? 400 : 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await findAuthorizedModule(id, session.userId, session.role);
  if (!existing) {
    return NextResponse.json({ error: "Modul tidak ditemukan." }, { status: 404 });
  }

  await prisma.learningModule.delete({ where: { id: existing.id } });
  if (existing.attachmentKey) {
    await deletePrivateFile(existing.attachmentKey);
  }

  return NextResponse.json({ ok: true });
}
