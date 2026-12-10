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

const refreshCodeSchema = z.object({
  action: z.literal("refreshCode"),
  validMinutes: z.coerce.number().int().min(1).max(1440).optional().default(90),
  code: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-Z0-9]{4,10}$/,
        "Kode presensi kustom harus 4–10 karakter huruf/angka.",
      )
      .optional(),
  ),
  close: z.boolean().optional().default(false),
});

const recordAttendanceSchema = z.object({
  action: z.literal("recordAttendance"),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(["HADIR", "IZIN", "SAKIT", "ALPHA"]),
      }),
    )
    .min(1, "Daftar presensi warga belajar tidak boleh kosong."),
});

const updateSessionSchema = z.object({
  action: z.literal("updateSession"),
  title: z.string().trim().min(3, "Judul sesi minimal 3 karakter.").optional(),
  mode: z.enum(["TATAP_MUKA", "TUTORIAL", "MANDIRI"]).optional(),
  durationJp: z.coerce.number().int().min(1).max(12).optional(),
  scheduledAt: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Format jadwal tidak valid.")
    .optional(),
  meetingUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (v) => v === undefined || v === "" || isValidHttpUrl(v),
      "Tautan pertemuan daring harus berupa URL http/https yang valid.",
    ),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

const patchSessionSchema = z.discriminatedUnion("action", [
  refreshCodeSchema,
  recordAttendanceSchema,
  updateSessionSchema,
]);

async function getAuthorizedSession(
  sessionId: string,
  userId: string,
  role: string,
) {
  return prisma.classSession.findFirst({
    where: {
      id: sessionId,
      ...(role === "TUTOR"
        ? { teachingAssignment: { tutor: { userId } } }
        : {}),
    },
    include: {
      teachingAssignment: {
        select: { id: true, classroomId: true },
      },
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await params;
  const existing = await getAuthorizedSession(id, session.userId, session.role);
  if (!existing) {
    return NextResponse.json(
      { error: "Sesi kelas tidak ditemukan atau bukan wewenang Anda." },
      { status: 404 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = patchSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Permintaan tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.action === "refreshCode") {
    if (data.close) {
      const updated = await prisma.classSession.update({
        where: { id: existing.id },
        data: { codeExpiresAt: new Date(0) },
      });
      return NextResponse.json({ ok: true, session: updated });
    }

    const nextCode = data.code ?? generateAttendanceCode(6);
    const nextExpiresAt = new Date(Date.now() + data.validMinutes * 60_000);
    const updated = await prisma.classSession.update({
      where: { id: existing.id },
      data: {
        attendanceCode: nextCode,
        codeExpiresAt: nextExpiresAt,
      },
    });
    return NextResponse.json({ ok: true, session: updated });
  }

  if (data.action === "recordAttendance") {
    const enrollments = await prisma.enrollment.findMany({
      where: { classroomId: existing.teachingAssignment.classroomId },
      select: { studentId: true },
    });
    const allowedStudentIds = new Set(enrollments.map((e) => e.studentId));
    const invalidEntry = data.entries.find(
      (entry) => !allowedStudentIds.has(entry.studentId),
    );
    if (invalidEntry) {
      return NextResponse.json(
        {
          error:
            "Terdapat warga belajar yang tidak terdaftar pada Rombel sesi ini.",
        },
        { status: 400 },
      );
    }

    const now = new Date();
    const attendances = await prisma.$transaction(
      data.entries.map((entry) =>
        prisma.attendance.upsert({
          where: {
            sessionId_studentId: {
              sessionId: existing.id,
              studentId: entry.studentId,
            },
          },
          create: {
            sessionId: existing.id,
            studentId: entry.studentId,
            status: entry.status,
            checkedInAt: now,
          },
          update: {
            status: entry.status,
            checkedInAt: now,
          },
        }),
      ),
    );

    return NextResponse.json({
      ok: true,
      updatedCount: attendances.length,
    });
  }

  const updated = await prisma.classSession.update({
    where: { id: existing.id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.mode !== undefined ? { mode: data.mode } : {}),
      ...(data.durationJp !== undefined ? { durationJp: data.durationJp } : {}),
      ...(data.scheduledAt !== undefined
        ? { scheduledAt: new Date(data.scheduledAt) }
        : {}),
      ...(data.meetingUrl !== undefined
        ? { meetingUrl: data.meetingUrl || null }
        : {}),
      ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
    },
  });

  return NextResponse.json({ ok: true, session: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || (session.role !== "TUTOR" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await params;
  const existing = await getAuthorizedSession(id, session.userId, session.role);
  if (!existing) {
    return NextResponse.json(
      { error: "Sesi kelas tidak ditemukan atau bukan wewenang Anda." },
      { status: 404 },
    );
  }

  await prisma.classSession.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
