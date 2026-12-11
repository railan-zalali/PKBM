import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateTotalSkk, pickActiveEnrollment, type LearningMode } from "@/lib/skk";
import {
  SiswaJadwalClient,
  type SiswaSessionCardItem,
  type SiswaSubjectSkkSummary,
  type StudentAttendanceStatus,
} from "@/components/SiswaJadwalClient";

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

export default async function SiswaJadwalPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const nowMs = Date.now();

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      enrollments: {
        where: { status: "AKTIF" },
        include: {
          classroom: {
            include: {
              academicYear: true,
              program: true,
              teachingAssignments: {
                include: {
                  subject: true,
                  tutor: { include: { user: true } },
                  modules: {
                    where: { isPublished: true },
                    orderBy: { orderIndex: "asc" },
                    select: { id: true, estimatedJp: true },
                  },
                  sessions: {
                    orderBy: { scheduledAt: "asc" },
                  },
                },
              },
            },
          },
        },
      },
      attendances: true,
      progress: { select: { moduleId: true } },
    },
  });

  if (!student) redirect("/masuk");

  const activeClassroom = pickActiveEnrollment(student.enrollments)?.classroom ?? null;
  const teachingAssignments = activeClassroom?.teachingAssignments ?? [];

  const attendanceBySessionId = new Map(
    student.attendances.map((att) => [
      att.sessionId,
      att.status as Exclude<StudentAttendanceStatus, null>,
    ]),
  );
  const completedModuleIds = new Set(student.progress.map((p) => p.moduleId));

  const sessionCards: SiswaSessionCardItem[] = teachingAssignments
    .flatMap((ta) =>
      ta.sessions.map((sess) => {
        const expiresMs = sess.codeExpiresAt ? sess.codeExpiresAt.getTime() : null;
        const isCodeOpen = Boolean(
          sess.attendanceCode && (expiresMs === null || expiresMs > nowMs),
        );

        return {
          id: sess.id,
          teachingAssignmentId: ta.id,
          subjectName: ta.subject.name,
          tutorName: ta.tutor.user.name,
          title: sess.title,
          mode: sess.mode as LearningMode,
          durationJp: sess.durationJp,
          scheduledAtIso: sess.scheduledAt.toISOString(),
          scheduledAtLabel: formatDateTimeWib(sess.scheduledAt),
          meetingUrl: sess.meetingUrl,
          notes: sess.notes,
          isCodeOpen,
          codeExpiresAtLabel:
            sess.codeExpiresAt && expiresMs && expiresMs > 0
              ? formatTimeWib(sess.codeExpiresAt)
              : null,
          attendanceStatus: attendanceBySessionId.get(sess.id) ?? null,
        };
      }),
    )
    .sort(
      (a, b) =>
        new Date(a.scheduledAtIso).getTime() -
        new Date(b.scheduledAtIso).getTime(),
    );

  const subjectSummaries: SiswaSubjectSkkSummary[] = teachingAssignments.map(
    (ta) => {
      const tatapMukaActs: Array<{ mode: LearningMode; jp: number }> = [];
      const tutorialActs: Array<{ mode: LearningMode; jp: number }> = [];
      const mandiriActs: Array<{ mode: LearningMode; jp: number }> = [];

      for (const sess of ta.sessions) {
        if (attendanceBySessionId.get(sess.id) === "HADIR") {
          const mode = sess.mode as LearningMode;
          if (mode === "TATAP_MUKA") {
            tatapMukaActs.push({ mode: "TATAP_MUKA", jp: sess.durationJp });
          } else if (mode === "TUTORIAL") {
            tutorialActs.push({ mode: "TUTORIAL", jp: sess.durationJp });
          } else {
            mandiriActs.push({ mode: "MANDIRI", jp: sess.durationJp });
          }
        }
      }

      const completedModules = ta.modules.filter((m) =>
        completedModuleIds.has(m.id),
      );
      for (const mod of completedModules) {
        mandiriActs.push({ mode: "MANDIRI", jp: mod.estimatedJp });
      }

      const jpTatapMuka = tatapMukaActs.reduce((s, a) => s + a.jp, 0);
      const jpTutorial = tutorialActs.reduce((s, a) => s + a.jp, 0);
      const jpMandiri = mandiriActs.reduce((s, a) => s + a.jp, 0);

      const skkTatapMuka = calculateTotalSkk(tatapMukaActs);
      const skkTutorial = calculateTotalSkk(tutorialActs);
      const skkMandiri = calculateTotalSkk(mandiriActs);
      const totalSkk = calculateTotalSkk([
        ...tatapMukaActs,
        ...tutorialActs,
        ...mandiriActs,
      ]);

      return {
        teachingAssignmentId: ta.id,
        subjectName: ta.subject.name,
        subjectCategory: ta.subject.category,
        tutorName: ta.tutor.user.name,
        targetSkk: ta.subject.targetSkk,
        jpTatapMuka,
        skkTatapMuka,
        jpTutorial,
        skkTutorial,
        jpMandiri,
        skkMandiri,
        completedModulesCount: completedModules.length,
        totalModulesCount: ta.modules.length,
        totalSkk,
      };
    },
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Jadwal Blended Learning & Presensi SKK
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Jadwal Sesi, Check-in Kehadiran & Capaian SKK
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {activeClassroom
            ? `${activeClassroom.name} • ${activeClassroom.program.name} • Semester ${activeClassroom.academicYear.semester} ${activeClassroom.academicYear.name}`
            : "Anda belum ditempatkan pada Rombel aktif. Hubungi Admin / Operator PKBM."}
        </p>
      </div>

      <SiswaJadwalClient
        sessions={sessionCards}
        subjectSummaries={subjectSummaries}
      />
    </div>
  );
}
