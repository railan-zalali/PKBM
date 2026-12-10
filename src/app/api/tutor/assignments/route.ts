import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deletePrivateFile } from "@/lib/storage";

const createAssignmentSchema = z.object({
  teachingAssignmentId: z.string().min(1),
  type: z.enum(["TUGAS", "PROJEK_P5"]),
  title: z.string().trim().min(4, "Judul tugas minimal 4 karakter"),
  description: z.string().trim().min(10, "Instruksi/rubrik minimal 10 karakter"),
  dueAt: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Format tenggat waktu tidak valid"),
  maxScore: z.coerce.number().int().min(10).max(1000).default(100),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
      { status: 400 },
    );
  }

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

  const assignment = await prisma.assignment.create({
    data: {
      teachingAssignmentId: ta.id,
      type: parsed.data.type,
      title: parsed.data.title,
      description: parsed.data.description,
      dueAt: new Date(parsed.data.dueAt),
      maxScore: parsed.data.maxScore,
    },
  });

  return NextResponse.json({ ok: true, assignment }, { status: 201 });
}

const updateAssignmentSchema = z.object({
  id: z.string().min(1, "id tugas wajib diisi"),
  type: z.enum(["TUGAS", "PROJEK_P5"]).optional(),
  title: z.string().trim().min(4, "Judul tugas minimal 4 karakter").optional(),
  description: z
    .string()
    .trim()
    .min(10, "Instruksi/rubrik minimal 10 karakter")
    .optional(),
  dueAt: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Format tenggat waktu tidak valid")
    .optional(),
  maxScore: z.coerce.number().int().min(10).max(1000).optional(),
});

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = updateAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.assignment.findFirst({
    where: {
      id: parsed.data.id,
      ...(session.role === "TUTOR"
        ? { teachingAssignment: { tutor: { userId: session.userId } } }
        : {}),
    },
    select: { id: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Tugas tidak ditemukan atau bukan wewenang Anda." },
      { status: 404 },
    );
  }

  const assignment = await prisma.assignment.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.dueAt !== undefined
        ? { dueAt: new Date(parsed.data.dueAt) }
        : {}),
      ...(parsed.data.maxScore !== undefined
        ? { maxScore: parsed.data.maxScore }
        : {}),
    },
  });

  return NextResponse.json({ ok: true, assignment });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id tugas wajib diisi." }, { status: 400 });
  }

  const existing = await prisma.assignment.findFirst({
    where: {
      id,
      ...(session.role === "TUTOR"
        ? { teachingAssignment: { tutor: { userId: session.userId } } }
        : {}),
    },
    include: { submissions: { select: { fileKey: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
  }

  await prisma.assignment.delete({ where: { id: existing.id } });
  await Promise.all(
    existing.submissions
      .map((s) => s.fileKey)
      .filter((k): k is string => Boolean(k))
      .map((k) => deletePrivateFile(k)),
  );

  return NextResponse.json({ ok: true });
}
