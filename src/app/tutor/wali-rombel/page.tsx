import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  TutorWaliManager,
  type WaliClassroomItem,
} from "@/components/TutorWaliManager";

export const dynamic = "force-dynamic";

export default async function TutorWaliRombelPage() {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
      waliClassrooms: {
        include: {
          academicYear: true,
          teachingAssignments: {
            include: {
              subject: true,
              subjectGrades: true,
              sessions: { select: { id: true } },
            },
          },
          enrollments: {
            where: { status: "AKTIF" },
            include: {
              student: {
                include: {
                  user: true,
                  attendances: true,
                },
              },
              reportCard: {
                include: { digitalDocument: true },
              },
            },
            orderBy: { student: { user: { name: "asc" } } },
          },
        },
      },
    },
  });

  if (!tutor) redirect("/masuk");

  const classrooms: WaliClassroomItem[] = tutor.waliClassrooms.map((c) => {
    const classSessionIds = new Set(
      c.teachingAssignments.flatMap((ta) => ta.sessions.map((s) => s.id)),
    );
    return {
      id: c.id,
      name: c.name,
      academicPeriod: `Semester ${c.academicYear.semester} ${c.academicYear.name}`,
      enrollments: c.enrollments.map((enr) => {
        const st = enr.student;
        const rc = enr.reportCard;
        const scopedAttendances = st.attendances.filter((a) =>
          classSessionIds.has(a.sessionId),
        );

        return {
          enrollmentId: enr.id,
          studentName: st.user.name,
          nisn: st.nisn,
          fundingType: st.fundingType,
          subjectGrades: c.teachingAssignments.map((ta) => {
            const g = ta.subjectGrades.find((sg) => sg.studentId === st.id);
            return {
              subjectName: ta.subject.name,
              category: ta.subject.category,
              finalScore: g?.finalScore ?? null,
              predicate: g?.predicate ?? null,
            };
          }),
          autoAttendance: {
            sakit: scopedAttendances.filter((a) => a.status === "SAKIT").length,
            izin: scopedAttendances.filter((a) => a.status === "IZIN").length,
            alpha: scopedAttendances.filter((a) => a.status === "ALPHA").length,
          },
          reportStatus: rc?.status ?? "DRAFT",
          verifyCode: rc?.digitalDocument?.verifyCode ?? null,
          waliNotes: rc?.waliNotes ?? "",
          p5Notes: rc?.p5Notes ?? "",
          sickDays: rc?.sickDays ?? 0,
          permitDays: rc?.permitDays ?? 0,
          alphaDays: rc?.alphaDays ?? 0,
          promotionDecision:
            rc?.promotionDecision ?? "Tuntas Semester Berjalan",
        };
      }),
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Perwalian Rombongan Belajar
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Kompilasi E-Rapor & Catatan Wali Rombel
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau kelengkapan nilai seluruh mata pelajaran warga belajar, lengkapi
          catatan sikap & P5, lalu ajukan E-Rapor untuk ditandatangani Kepala PKBM.
        </p>
      </div>

      <TutorWaliManager classrooms={classrooms} />
    </div>
  );
}
