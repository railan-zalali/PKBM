import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const createYearSchema = z.object({
  name: z.string().trim().min(4, "Nama tahun ajaran wajib diisi (mis. 2027/2028)"),
  semester: z.enum(["GANJIL", "GENAP"]),
  isActive: z.boolean().optional().default(false),
});

const patchYearSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean(),
});

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = createYearSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tahun ajaran tidak valid." },
      { status: 400 },
    );
  }

  try {
    const year = await prisma.$transaction(async (tx) => {
      if (parsed.data.isActive) {
        await tx.academicYear.updateMany({ data: { isActive: false } });
      }
      return tx.academicYear.create({ data: parsed.data });
    });

    return NextResponse.json({ ok: true, year }, { status: 201 });
  } catch {
    return NextResponse.json(
      {
        error: `Tahun ajaran ${parsed.data.name} semester ${parsed.data.semester} sudah ada.`,
      },
      { status: 409 },
    );
  }
}

export async function PATCH(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = patchYearSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Input tidak valid." }, { status: 400 });
  }

  const year = await prisma.$transaction(async (tx) => {
    if (parsed.data.isActive) {
      await tx.academicYear.updateMany({ data: { isActive: false } });
    }
    return tx.academicYear.update({
      where: { id: parsed.data.id },
      data: { isActive: parsed.data.isActive },
    });
  });

  return NextResponse.json({ ok: true, year });
}
