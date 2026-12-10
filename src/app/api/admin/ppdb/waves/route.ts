import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const waveCreateSchema = z.object({
  name: z.string().min(3, "Nama gelombang minimal 3 karakter"),
  academicYear: z.string().min(4, "Tahun ajaran wajib diisi"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quota: z.coerce.number().int().min(1).default(100),
  isOpen: z.boolean().default(true),
  announcement: z.string().max(500).optional(),
});

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = waveCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data gelombang tidak valid." },
      { status: 400 },
    );
  }

  const wave = await prisma.ppdbWave.create({
    data: {
      ...parsed.data,
      announcement: parsed.data.announcement || null,
    },
  });

  return NextResponse.json({ ok: true, wave }, { status: 201 });
}
