import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deletePrivateFile, savePrivateFile } from "@/lib/storage";
import { toSafeVideoEmbedUrl } from "@/lib/video";

const moduleSchema = z.object({
  teachingAssignmentId: z.string().min(1),
  title: z.string().trim().min(3, "Judul modul minimal 3 karakter"),
  summary: z.string().trim().min(5, "Ringkasan modul minimal 5 karakter"),
  content: z.string().trim().min(10, "Isi materi modul minimal 10 karakter"),
  videoUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (v) => !v || toSafeVideoEmbedUrl(v) !== null,
      "Link video harus berupa URL YouTube atau Google Drive yang valid.",
    ),
  estimatedJp: z.coerce.number().int().min(1).max(24).default(3),
  orderIndex: z.coerce.number().int().min(1).default(1),
  isPublished: z.preprocess(
    (v) => v === true || v === "true",
    z.boolean().default(true),
  ),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let savedKey: string | null = null;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let raw: Record<string, unknown> = {};
    let attachmentFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      for (const k of [
        "teachingAssignmentId",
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

    const parsed = moduleSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data modul tidak valid." },
        { status: 400 },
      );
    }

    // Verify Tutor owns this teachingAssignment
    const ta = await prisma.teachingAssignment.findFirst({
      where: {
        id: parsed.data.teachingAssignmentId,
        ...(session.role === "TUTOR" ? { tutor: { userId: session.userId } } : {}),
      },
      select: { id: true },
    });
    if (!ta) {
      return NextResponse.json(
        { error: "Kelas ampuan tidak ditemukan atau bukan wewenang Anda." },
        { status: 403 },
      );
    }

    let attachmentName: string | null = null;
    if (attachmentFile) {
      const buffer = Buffer.from(await attachmentFile.arrayBuffer());
      const saved = await savePrivateFile({
        folder: `modules/${ta.id}`,
        originalName: attachmentFile.name,
        mimeType: attachmentFile.type || "application/octet-stream",
        buffer,
      });
      savedKey = saved.fileKey;
      attachmentName = attachmentFile.name;
    }

    const created = await prisma.learningModule.create({
      data: {
        teachingAssignmentId: ta.id,
        title: parsed.data.title,
        summary: parsed.data.summary,
        content: parsed.data.content,
        videoUrl: parsed.data.videoUrl || null,
        attachmentName,
        attachmentKey: savedKey,
        estimatedJp: parsed.data.estimatedJp,
        orderIndex: parsed.data.orderIndex,
        isPublished: parsed.data.isPublished,
      },
    });

    return NextResponse.json({ ok: true, module: created }, { status: 201 });
  } catch (err) {
    if (savedKey) await deletePrivateFile(savedKey);
    const msg = err instanceof Error ? err.message : "Gagal menyimpan modul.";
    return NextResponse.json(
      { error: msg },
      { status: msg.includes("Format") || msg.includes("Ukuran") ? 400 : 500 },
    );
  }
}
