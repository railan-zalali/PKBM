import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { LearningMode } from "@/lib/skk";
import {
  TutorPresensiManager,
  type AttendanceStatus,
  type TutorPresensiClassItem,
} from "@/components/TutorPresensiManager";

export const dynamic = "force-dynamic";

function formatDateTimeWib(date: Date): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(date) + " WIB"
  );
}

function formatTimeWib(date: Date): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(date) + " WIB"
  );
}

export default async function TutorPresensiPage({
  searchParams,
}: {
  searchParams: Promise<{ kelas?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const params = await searchParams;
  const nowMs = Date.now();

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
      teachingSubjects: {
        include: {
          subject: true,
          classroom: {
            include: {
              enrollments: {
                where: { status: "AKTIF" },
                include: {
                  student: {
                    include: {
                      user: true,
                      progress: { select: { moduleId: true } },
                    },
                  },
                },
                orderBy: {
                  student: {
                    user: { name: "asc" },
                  },
                },
              },
            },
          },
          modules: {
            where: { isPublished: true },
            orderBy: { orderIndex: "asc" },
            select: { id: true, title: true, estimatedJp: true },
          },
          sessions: {
            orderBy: { scheduledAt: "desc" },
            include: { attendances: true },
          },
        },
      },
    },
  });

  if (!tutor) redirect("/masuk");

  const classItems: TutorPresensiClassItem[] = tutor.teachingSubjects.map(
    (ta) => ({
      id: ta.id,
      classroomName: ta.classroom.name,
      subjectName: ta.subject.name,
      subjectCode: ta.subject.code,
      subjectCategory: ta.subject.category,
      targetSkk: ta.subject.targetSkk,
      modules: ta.modules,
      students: ta.classroom.enrollments.map((enr) => ({
        id: enr.student.id,
        name: enr.student.user.name,
        nisn: enr.student.nisn,
        completedModuleIds: enr.student.progress.map((p) => p.moduleId),
      })),
      sessions: ta.sessions.map((sess) => {
        const attendanceMap: Record<string, AttendanceStatus> = {};
        for (const att of sess.attendances) {
          attendanceMap[att.studentId] = att.status as AttendanceStatus;
        }
        const expiresMs = sess.codeExpiresAt ? sess.codeExpiresAt.getTime() : null;
        const isManuallyClosed = expiresMs === 0;
        const isCodeOpen = Boolean(
          sess.attendanceCode && (expiresMs === null || expiresMs > nowMs),
        );

        return {
          id: sess.id,
          title: sess.title,
          mode: sess.mode as LearningMode,
          durationJp: sess.durationJp,
          scheduledAtIso: sess.scheduledAt.toISOString(),
          scheduledAtLabel: formatDateTimeWib(sess.scheduledAt),
          meetingUrl: sess.meetingUrl,
          attendanceCode: sess.attendanceCode,
          codeExpiresAtIso: sess.codeExpiresAt
            ? sess.codeExpiresAt.toISOString()
            : null,
          codeExpiresAtLabel:
            sess.codeExpiresAt && expiresMs && expiresMs > 0
              ? formatTimeWib(sess.codeExpiresAt)
              : null,
          isCodeOpen,
          isManuallyClosed,
          notes: sess.notes,
          attendances: attendanceMap,
        };
      }),
    }),
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Blended Learning & Konversi Beban Belajar
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Jadwal Sesi, Kode Presensi & Rekap SKK
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola sesi Tatap Muka, Tutorial Daring, dan Mandiri, buka kode
          presensi mandiri untuk Warga Belajar, atau catat kehadiran manual.
        </p>
      </div>

      <TutorPresensiManager
        classes={classItems}
        initialClassId={params.kelas}
      />
    </div>
  );
}
