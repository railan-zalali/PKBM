import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const faqCreateSchema = z.object({
  question: z.string().min(5, "Pertanyaan minimal 5 karakter"),
  answer: z.string().min(10, "Jawaban minimal 10 karakter"),
  orderIndex: z.coerce.number().int().min(1).default(1),
});

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = faqCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data FAQ tidak valid." },
      { status: 400 },
    );
  }

  const faq = await prisma.faqItem.create({ data: parsed.data });
  return NextResponse.json({ ok: true, faq }, { status: 201 });
}
