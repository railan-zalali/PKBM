import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const programCreateSchema = z.object({
  entity: z.literal("program"),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{3,20}$/, "Kode program huruf besar/angka (mis. PAKET_A)"),
  name: z.string().trim().min(3),
  equivalentLevel: z.string().trim().min(3),
  phases: z.string().trim().min(2),
  jpMinutes: z.coerce.number().int().min(20).max(90),
  description: z.string().trim().min(10),
  scheduleSummary: z.string().trim().min(5),
  registrationFee: z.coerce.number().int().min(0),
  monthlyFee: z.coerce.number().int().min(0),
});

const subjectCreateSchema = z.object({
  entity: z.literal("subject"),
  programId: z.string().min(1),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, "Kode mapel mis. PC-FIS atau PB-IPS"),
  name: z.string().trim().min(3),
  phase: z.string().trim().min(1).max(6),
  category: z.enum(["UMUM", "PEMBERDAYAAN_P5"]),
  targetSkk: z.coerce.number().int().min(1).max(20),
  description: z.string().trim().min(5),
});

const patchSchema = z.discriminatedUnion("entity", [
  z.object({
    entity: z.literal("program"),
    id: z.string().min(1),
    name: z.string().trim().min(3).optional(),
    registrationFee: z.coerce.number().int().min(0).optional(),
    monthlyFee: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  }),
  z.object({
    entity: z.literal("subject"),
    id: z.string().min(1),
    name: z.string().trim().min(3).optional(),
    phase: z.string().trim().min(1).max(6).optional(),
    category: z.enum(["UMUM", "PEMBERDAYAAN_P5"]).optional(),
    targetSkk: z.coerce.number().int().min(1).max(20).optional(),
    description: z.string().trim().min(5).optional(),
  }),
]);

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  if (body?.entity === "program") {
    const parsed = programCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data program tidak valid." },
        { status: 400 },
      );
    }
    const { entity: _e, ...data } = parsed.data;
    try {
      const program = await prisma.program.create({ data });
      return NextResponse.json({ ok: true, program }, { status: 201 });
    } catch {
      return NextResponse.json(
        { error: `Kode program ${data.code} sudah digunakan.` },
        { status: 409 },
      );
    }
  }

  const parsed = subjectCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data mata pelajaran tidak valid." },
      { status: 400 },
    );
  }
  const { entity: _e, ...data } = parsed.data;
  try {
    const subject = await prisma.subject.create({ data });
    return NextResponse.json({ ok: true, subject }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: `Kode mata pelajaran ${data.code} sudah digunakan.` },
      { status: 409 },
    );
  }
}

export async function PATCH(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid." },
      { status: 400 },
    );
  }

  if (parsed.data.entity === "program") {
    const { entity: _e, id, ...data } = parsed.data;
    const program = await prisma.program.update({ where: { id }, data });
    return NextResponse.json({ ok: true, program });
  }

  const { entity: _e, id, ...data } = parsed.data;
  const subject = await prisma.subject.update({ where: { id }, data });
  return NextResponse.json({ ok: true, subject });
}

export async function DELETE(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("subjectId");
  if (!id) {
    return NextResponse.json({ error: "subjectId wajib diisi." }, { status: 400 });
  }

  try {
    await prisma.subject.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Mata pelajaran tidak ditemukan." },
      { status: 404 },
    );
  }
}
