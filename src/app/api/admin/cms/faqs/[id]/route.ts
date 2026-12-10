import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const faqUpdateSchema = z.object({
  question: z.string().min(5).optional(),
  answer: z.string().min(10).optional(),
  orderIndex: z.coerce.number().int().min(1).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = faqUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data FAQ tidak valid." },
      { status: 400 },
    );
  }

  try {
    const faq = await prisma.faqItem.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ ok: true, faq });
  } catch {
    return NextResponse.json({ error: "FAQ tidak ditemukan." }, { status: 404 });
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
    await prisma.faqItem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "FAQ tidak ditemukan." }, { status: 404 });
  }
}
