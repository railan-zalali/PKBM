import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";
import { buildSignedFileUrl } from "@/lib/storage";
import {
  TutorTugasGrader,
  type GraderSubmissionItem,
  type TutorAssignmentSummary,
} from "@/components/TutorTugasGrader";

export const dynamic = "force-dynamic";

export default async function TutorTugasPage({
  searchParams,
}: {
  searchParams: Promise<{ kelas?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const params = await searchParams;

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
      teachingSubjects: {
        include: {
          subject: true,
          classroom: {
            include: {
              _count: {
                select: { enrollments: { where: { status: "AKTIF" } } },
              },
            },
          },
          assignments: {
            orderBy: { dueAt: "asc" },
            include: {
              submissions: {
                orderBy: { submittedAt: "desc" },
                include: { student: { include: { user: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!tutor) redirect("/masuk");

  const classes = tutor.teachingSubjects.map((ta) => ({
    id: ta.id,
    label: `${ta.subject.name} — ${ta.classroom.name}`,
  }));

  const assignmentSummaries: TutorAssignmentSummary[] =
    tutor.teachingSubjects.flatMap((ta) =>
      ta.assignments.map((asg) => ({
        id: asg.id,
        teachingAssignmentId: ta.id,
        classroomName: ta.classroom.name,
        subjectName: ta.subject.name,
        type: asg.type,
        title: asg.title,
        description: asg.description,
        dueAtIso: asg.dueAt.toLocaleDateString("en-CA", {
          timeZone: "Asia/Jakarta",
        }),
        dueAtLabel: formatDateId(asg.dueAt),
        maxScore: asg.maxScore,
        submissionCount: asg.submissions.length,
        gradedCount: asg.submissions.filter((s) => s.score !== null).length,
        studentCount: ta.classroom._count.enrollments,
      })),
    );

  const submissionItems: GraderSubmissionItem[] =
    tutor.teachingSubjects.flatMap((ta) =>
      ta.assignments.flatMap((asg) =>
        asg.submissions.map((sub) => ({
          id: sub.id,
          assignmentId: asg.id,
          assignmentTitle: asg.title,
          assignmentType: asg.type,
          assignmentRubric: asg.description,
          maxScore: asg.maxScore,
          teachingAssignmentId: ta.id,
          classroomName: ta.classroom.name,
          subjectName: ta.subject.name,
          studentName: sub.student.user.name,
          studentNisn: sub.student.nisn,
          answerText: sub.answerText,
          fileName: sub.fileName,
          mimeType: sub.mimeType,
          previewUrl: sub.fileKey ? buildSignedFileUrl(sub.fileKey, 900) : null,
          score: sub.score,
          feedback: sub.feedback,
          submittedAtLabel: formatDateId(sub.submittedAt),
          isLate: sub.submittedAt.getTime() > asg.dueAt.getTime(),
        })),
      ),
    );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Evaluasi Kompetensi & Pemberdayaan P5
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Penugasan, Projek P5 & Quick Grader
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Periksa kiriman foto/PDF dan laporan warga belajar secara berdampingan,
          berikan nilai cepat, atau buat penugasan baru.
        </p>
      </div>

      <TutorTugasGrader
        classes={classes}
        assignments={assignmentSummaries}
        submissions={submissionItems}
        initialClassId={params.kelas}
      />
    </div>
  );
}
