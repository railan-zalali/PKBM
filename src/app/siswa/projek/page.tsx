import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId, pickActiveEnrollment } from "@/lib/skk";
import { buildSignedFileUrl } from "@/lib/storage";
import {
  StudentSubmissionCard,
  type StudentTaskData,
} from "@/components/StudentSubmissionCard";

export const dynamic = "force-dynamic";

export default async function SiswaProjekPage({
  searchParams,
}: {
  searchParams: Promise<{ tipe?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const params = await searchParams;
  const activeType = params.tipe?.toUpperCase() || "ALL";

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      enrollments: {
        where: { status: "AKTIF" },
        include: {
          classroom: {
            include: {
              academicYear: true,
              teachingAssignments: {
                include: {
                  subject: true,
                  assignments: {
                    orderBy: { dueAt: "asc" },
                    include: {
                      submissions: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!student) redirect("/masuk");

  const classroom = pickActiveEnrollment(student.enrollments)?.classroom;
  const nowMs = Date.now();
  const allTasks: StudentTaskData[] = (classroom?.teachingAssignments ?? [])
    .flatMap((ta) =>
      ta.assignments.map((asg) => {
        const sub =
          asg.submissions.find((s) => s.studentId === student.id) ?? null;
        return {
          id: asg.id,
          type: asg.type,
          title: asg.title,
          description: asg.description,
          subjectName: ta.subject.name,
          dueAtLabel: formatDateId(asg.dueAt),
          isOverdue: !sub && asg.dueAt.getTime() < nowMs,
          maxScore: asg.maxScore,
          submission: sub
            ? {
                answerText: sub.answerText,
                fileName: sub.fileName,
                fileUrl: sub.fileKey
                  ? buildSignedFileUrl(sub.fileKey, 900)
                  : null,
                score: sub.score,
                feedback: sub.feedback,
                submittedAtLabel: formatDateId(sub.submittedAt),
                isLate: sub.submittedAt.getTime() > asg.dueAt.getTime(),
              }
            : null,
        };
      }),
    )
    .filter((t) => activeType === "ALL" || t.type === activeType);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Kurikulum Merdeka Kesetaraan
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Tugas Mata Pelajaran & Projek P5 / Keterampilan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kumpulkan laporan teks atau unggah foto/PDF hasil praktik (dikompresi
            otomatis agar hemat kuota), serta pantau nilai dan komentar tutor.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: "ALL", label: "Semua" },
            { key: "PROJEK_P5", label: "Projek P5 & Keterampilan" },
            { key: "TUGAS", label: "Tugas Mapel Umum" },
          ].map((f) => (
            <Link
              key={f.key}
              href={f.key === "ALL" ? "/siswa/projek" : `/siswa/projek?tipe=${f.key}`}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeType === f.key
                  ? "bg-navy-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      {allTasks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Belum ada penugasan pada filter ini.
        </div>
      ) : (
        <div className="space-y-4">
          {allTasks.map((task) => (
            <StudentSubmissionCard key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  );
}
