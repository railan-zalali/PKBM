import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
      { error: "Hanya Kepala PKBM yang berwenang menyetujui dokumen." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Status tidak valid." }, { status: 400 });
  }

  const updated = await prisma.digitalDocument.update({
    where: { id },
    data: {
      status: parsed.data.status,
      approvedBy: session.name,
      approvedAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true, document: updated });
}
