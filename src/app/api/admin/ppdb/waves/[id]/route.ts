import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const wavePatchSchema = z.object({
  name: z.string().min(3).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  quota: z.coerce.number().int().min(1).optional(),
  isOpen: z.boolean().optional(),
  announcement: z.string().max(500).optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = wavePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  try {
    const wave = await prisma.ppdbWave.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ ok: true, wave });
  } catch {
    return NextResponse.json(
      { error: "Gelombang PPDB tidak ditemukan." },
      { status: 404 },
    );
  }
}
