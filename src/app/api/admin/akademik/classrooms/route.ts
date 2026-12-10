import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createClassroom"),
    academicYearId: z.string().min(1),
    programId: z.string().min(1),
    name: z.string().trim().min(3, "Nama rombel minimal 3 karakter"),
    phase: z.string().trim().min(1).max(6),
    gradeLevel: z.coerce.number().int().min(1).max(12),
    waliTutorId: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal("updateClassroom"),
    id: z.string().min(1),
    name: z.string().trim().min(3).optional(),
    waliTutorId: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal("enrollStudent"),
    classroomId: z.string().min(1),
    studentId: z.string().min(1),
  }),
  z.object({
    action: z.literal("removeEnrollment"),
    enrollmentId: z.string().min(1),
  }),
  z.object({
    action: z.literal("assignTutor"),
    classroomId: z.string().min(1),
    subjectId: z.string().min(1),
    tutorId: z.string().min(1),
  }),
  z.object({
    action: z.literal("removeTeaching"),
    teachingAssignmentId: z.string().min(1),
  }),
]);

export async function POST(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data rombel tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  try {
    switch (data.action) {
      case "createClassroom": {
        const classroom = await prisma.classroom.create({
          data: {
            academicYearId: data.academicYearId,
            programId: data.programId,
            name: data.name,
            phase: data.phase,
            gradeLevel: data.gradeLevel,
            waliTutorId: data.waliTutorId || null,
          },
        });
        return NextResponse.json({ ok: true, classroom }, { status: 201 });
      }
      case "updateClassroom": {
        const classroom = await prisma.classroom.update({
          where: { id: data.id },
          data: {
            ...(data.name ? { name: data.name } : {}),
            waliTutorId: data.waliTutorId || null,
          },
        });
        return NextResponse.json({ ok: true, classroom });
      }
      case "enrollStudent": {
        const enrollment = await prisma.enrollment.upsert({
          where: {
            studentId_classroomId: {
              studentId: data.studentId,
              classroomId: data.classroomId,
            },
          },
          update: { status: "AKTIF" },
          create: {
            studentId: data.studentId,
            classroomId: data.classroomId,
            status: "AKTIF",
          },
        });
        return NextResponse.json({ ok: true, enrollment }, { status: 201 });
      }
      case "removeEnrollment": {
        await prisma.enrollment.delete({ where: { id: data.enrollmentId } });
        return NextResponse.json({ ok: true });
      }
      case "assignTutor": {
        const assignment = await prisma.teachingAssignment.upsert({
          where: {
            classroomId_subjectId: {
              classroomId: data.classroomId,
              subjectId: data.subjectId,
            },
          },
          update: { tutorId: data.tutorId },
          create: {
            classroomId: data.classroomId,
            subjectId: data.subjectId,
            tutorId: data.tutorId,
          },
        });
        return NextResponse.json({ ok: true, assignment }, { status: 201 });
      }
      case "removeTeaching": {
        await prisma.teachingAssignment.delete({
          where: { id: data.teachingAssignmentId },
        });
        return NextResponse.json({ ok: true });
      }
    }
  } catch (err) {
    console.error("Classroom action error:", err);
    return NextResponse.json(
      { error: "Gagal memproses perubahan rombel." },
      { status: 500 },
    );
  }
}
