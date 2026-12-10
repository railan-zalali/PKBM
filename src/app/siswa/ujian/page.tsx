import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  SiswaExamListClient,
  type StudentExamDisplayStatus,
  type StudentExamListItem,
} from "@/components/SiswaExamListClient";

export const dynamic = "force-dynamic";

function formatCategoryLabel(category: string): string {
  switch (category) {
    case "KUIS_MODUL":
      return "KUIS MODUL";
    case "PTS":
      return "PTS";
    case "PAS":
      return "PAS";
    case "TRYOUT_UPK":
      return "TRYOUT UPK";
    default:
      return category.replace(/_/g, " ");
  }
}

function formatDateTimeRange(startAt: Date, endAt: Date): string {
  const fmt = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${fmt.format(startAt)} – ${fmt.format(endAt)}`;
}

export default async function SiswaUjianPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    select: { id: true },
  });
  if (!student) redirect("/masuk");

  const exams = await prisma.exam.findMany({
    where: {
      isPublished: true,
      teachingAssignment: {
        classroom: {
          enrollments: {
            some: { studentId: student.id, status: "AKTIF" },
          },
        },
      },
    },
    include: {
      teachingAssignment: {
        include: {
          subject: { select: { name: true } },
          classroom: { select: { name: true } },
        },
      },
      _count: {
        select: { questions: true },
      },
      attempts: {
        where: { studentId: student.id },
        take: 1,
      },
    },
    orderBy: { startAt: "asc" },
  });

  const now = new Date();

  const items: StudentExamListItem[] = exams.map((exam) => {
    const attempt = exam.attempts[0] ?? null;

    let displayStatus: StudentExamDisplayStatus;
    if (attempt?.status === "GRADED") {
      displayStatus = "GRADED";
    } else if (attempt?.status === "SUBMITTED") {
      displayStatus = "SUBMITTED";
    } else if (attempt?.status === "IN_PROGRESS") {
      displayStatus = "IN_PROGRESS";
    } else if (now < exam.startAt) {
      displayStatus = "UPCOMING";
    } else if (now <= exam.endAt) {
      displayStatus = "OPEN";
    } else {
      displayStatus = "MISSED";
    }

    const canRevealScore =
      exam.showScore &&
      attempt !== null &&
      attempt.status !== "IN_PROGRESS";

    return {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      category: exam.category,
      categoryLabel: formatCategoryLabel(exam.category),
      subjectName: exam.teachingAssignment.subject.name,
      classroomName: exam.teachingAssignment.classroom.name,
      durationMinutes: exam.durationMinutes,
      questionCount: exam._count.questions,
      maxTabSwitches: exam.maxTabSwitches,
      requiresToken: Boolean(exam.accessToken && exam.accessToken.trim()),
      showScore: exam.showScore,
      scheduleLabel: formatDateTimeRange(exam.startAt, exam.endAt),
      displayStatus,
      attempt: attempt
        ? {
            id: attempt.id,
            status: attempt.status,
            extraMinutes: attempt.extraMinutes,
            tabSwitchCount: attempt.tabSwitchCount,
            autoScore: canRevealScore ? attempt.autoScore : null,
            maxTotalPoints: canRevealScore ? attempt.maxTotalPoints : null,
            finalScore: canRevealScore ? attempt.finalScore : null,
          }
        : null,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Evaluasi Akademik & Standar AKM Kesetaraan
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Ujian Online (CBT) Warga Belajar
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Kerjakan Kuis Modul, PTS, PAS, maupun Tryout UPK dari ponsel atau
            komputer. Jawaban Anda tersimpan otomatis secara berkala dan tetap
            aman meskipun sinyal sempat terputus.
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-900">
          <ShieldCheck className="h-5 w-5 shrink-0 text-teal-700" />
          <div>
            <p className="font-bold text-teal-800">Hemat Kuota & Anti-Hilang</p>
            <p className="text-teal-700">
              Jawaban dicadangkan di perangkat selama mengerjakan.
            </p>
          </div>
        </div>
      </div>

      <SiswaExamListClient exams={items} />
    </div>
  );
}
