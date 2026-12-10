import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const newsUpdateSchema = z.object({
  title: z.string().min(5).optional(),
  category: z.enum(["PENGUMUMAN", "BERITA", "KEGIATAN_P5"]).optional(),
  excerpt: z.string().min(10).optional(),
  content: z.string().min(20).optional(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = newsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  try {
    const post = await prisma.newsPost.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ ok: true, post });
  } catch {
    return NextResponse.json({ error: "Berita tidak ditemukan." }, { status: 404 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  try {
    await prisma.newsPost.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Berita tidak ditemukan." }, { status: 404 });
  }
}
