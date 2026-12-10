import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, slugify } from "@/lib/admin-auth";

const newsCreateSchema = z.object({
  title: z.string().min(5, "Judul berita minimal 5 karakter"),
  category: z.enum(["PENGUMUMAN", "BERITA", "KEGIATAN_P5"]),
  excerpt: z.string().min(10, "Ringkasan minimal 10 karakter"),
  content: z.string().min(20, "Isi berita minimal 20 karakter"),
  isPublished: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = newsCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data berita tidak valid." },
        { status: 400 },
      );
    }

    const baseSlug = slugify(parsed.data.title) || `berita-${Date.now()}`;
    const existing = await prisma.newsPost.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const post = await prisma.newsPost.create({
      data: {
        ...parsed.data,
        slug,
        publishedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, post }, { status: 201 });
  } catch (err) {
    console.error("CMS news create error:", err);
    return NextResponse.json({ error: "Gagal membuat berita." }, { status: 500 });
  }
}
