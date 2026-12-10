import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateAttendanceCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const createSessionSchema = z.object({
  teachingAssignmentId: z.string().min(1, "Kelas ampuan wajib dipilih."),
  title: z.string().trim().min(3, "Judul sesi minimal 3 karakter."),
  mode: z.enum(["TATAP_MUKA", "TUTORIAL", "MANDIRI"]),
  durationJp: z.coerce.number().int().min(1).max(12),
  scheduledAt: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Format waktu jadwal tidak valid."),
  meetingUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (v) => !v || isValidHttpUrl(v),
      "Tautan pertemuan daring harus berupa URL http/https yang valid.",
    ),
  generateCode: z.boolean().optional().default(false),
  codeValidMinutes: z.coerce
    .number()
    .int()
    .min(5)
    .max(1440)
    .optional()
    .default(120),
  notes: z.string().trim().max(1000).optional(),
});

export async function POST(request: Request) {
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

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data sesi tidak valid." },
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

  const attendanceCode = parsed.data.generateCode
    ? generateAttendanceCode(6)
    : null;
  const codeExpiresAt = parsed.data.generateCode
    ? new Date(Date.now() + parsed.data.codeValidMinutes * 60_000)
    : null;

  const created = await prisma.classSession.create({
    data: {
      teachingAssignmentId: ta.id,
      title: parsed.data.title,
      mode: parsed.data.mode,
      durationJp: parsed.data.durationJp,
      scheduledAt: new Date(parsed.data.scheduledAt),
      meetingUrl: parsed.data.meetingUrl || null,
      attendanceCode,
      codeExpiresAt,
      notes: parsed.data.notes || null,
    },
  });

  return NextResponse.json({ ok: true, session: created }, { status: 201 });
}
