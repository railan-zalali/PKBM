import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Download,
  ClipboardList,
  Award,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId, jpToSkk } from "@/lib/skk";
import { buildSignedFileUrl } from "@/lib/storage";
import { toSafeVideoEmbedUrl } from "@/lib/video";
import { ModuleToggleButton } from "@/components/ModuleToggleButton";
import { ModuleViewBeacon } from "@/components/ModuleViewBeacon";
import { LazyVideoPlayer } from "@/components/LazyVideoPlayer";
import {
  StudentSubmissionCard,
  type StudentTaskData,
} from "@/components/StudentSubmissionCard";
import {
  ForumThreadSection,
  type ForumThreadItem,
} from "@/components/ForumThreadSection";

export const dynamic = "force-dynamic";

export default async function SiswaKelasDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const { id } = await params;

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    select: { id: true },
  });
  if (!student) redirect("/masuk");

  // Enforce student active enrollment in this teachingAssignment's classroom
  const ta = await prisma.teachingAssignment.findFirst({
    where: {
      id,
      classroom: {
        enrollments: {
          some: { studentId: student.id, status: "AKTIF" },
        },
      },
    },
    include: {
      subject: true,
      classroom: true,
      tutor: { include: { user: true } },
      modules: {
        where: { isPublished: true },
        orderBy: { orderIndex: "asc" },
      },
      assignments: {
        orderBy: { dueAt: "asc" },
        include: {
          submissions: {
            where: { studentId: student.id },
          },
        },
      },
      forumPosts: {
        where: { parentId: null },
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { id: true, name: true, role: true } },
          module: { select: { id: true, title: true } },
          replies: {
            orderBy: { createdAt: "asc" },
            include: {
              author: { select: { id: true, name: true, role: true } },
            },
          },
        },
      },
    },
  });

  if (!ta) notFound();

  const progressRecords = await prisma.moduleProgress.findMany({
    where: {
      studentId: student.id,
      moduleId: { in: ta.modules.map((m) => m.id) },
    },
    select: { moduleId: true },
  });
  const completedModIds = new Set(progressRecords.map((p) => p.moduleId));
  const viewRecords = await prisma.moduleView.findMany({
    where: {
      studentId: student.id,
      moduleId: { in: ta.modules.map((m) => m.id) },
    },
    select: { moduleId: true },
  });
  const viewedModIds = new Set(viewRecords.map((v) => v.moduleId));

  const nowMs = Date.now();
  const tasks: StudentTaskData[] = ta.assignments.map((asg) => {
    const sub = asg.submissions[0] ?? null;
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
            fileUrl: sub.fileKey ? buildSignedFileUrl(sub.fileKey, 900) : null,
            score: sub.score,
            feedback: sub.feedback,
            submittedAtLabel: formatDateId(sub.submittedAt),
            isLate: sub.submittedAt.getTime() > asg.dueAt.getTime(),
          }
        : null,
    };
  });

  const threads: ForumThreadItem[] = ta.forumPosts.map((p) => ({
    id: p.id,
    moduleId: p.moduleId,
    moduleTitle: p.module?.title ?? null,
    authorId: p.author.id,
    authorName: p.author.name,
    authorRole: p.author.role,
    content: p.content,
    createdAtLabel: formatDateId(p.createdAt),
    replies: p.replies.map((r) => ({
      id: r.id,
      authorId: r.author.id,
      authorName: r.author.name,
      authorRole: r.author.role,
      content: r.content,
      createdAtLabel: formatDateId(r.createdAt),
    })),
  }));

  return (
    <div className="space-y-6">
      <Link
        href="/siswa/kelas"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke Daftar Kelas
      </Link>

      {/* Header Ruang Kelas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  ta.subject.category === "PEMBERDAYAAN_P5"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-navy-50 text-navy-900"
                }`}
              >
                {ta.subject.category === "PEMBERDAYAAN_P5"
                  ? "Pemberdayaan & P5"
                  : "Mata Pelajaran Umum"}
              </span>
              <span className="font-semibold text-slate-500">
                {ta.classroom.name}
              </span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold text-slate-900">
              {ta.subject.name}
            </h1>
            <p className="text-xs text-slate-600">
              Tutor Pengampu: <strong>{ta.tutor.user.name}</strong> (
              {ta.tutor.specialization})
            </p>
          </div>

          <div className="rounded-xl bg-teal-50 px-4 py-2.5 text-right">
            <p className="flex items-center justify-end gap-1 text-[11px] font-bold text-teal-700">
              <Award className="h-3.5 w-3.5" /> Target Beban Belajar
            </p>
            <p className="font-mono text-base font-extrabold text-navy-900">
              {ta.subject.targetSkk} SKK
            </p>
          </div>
        </div>

        {/* Anchor Quick Jump */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5 text-xs font-semibold">
          <a
            href="#modul"
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-800 hover:bg-slate-200"
          >
            Modul Materi ({ta.modules.length})
          </a>
          <a
            href="#tugas"
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-800 hover:bg-slate-200"
          >
            Tugas & P5 ({tasks.length})
          </a>
          <a
            href="#diskusi"
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-800 hover:bg-slate-200"
          >
            Forum Diskusi ({threads.length})
          </a>
        </div>
      </div>

      {/* Bagian 1: Daftar Modul & Materi */}
      <section id="modul" className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
          <BookOpen className="h-5 w-5 text-navy-900" />
          Modul & Materi Pembelajaran Mandiri
        </h2>

        {ta.modules.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
            Tutor belum menerbitkan modul pada mata pelajaran ini.
          </div>
        ) : (
          ta.modules.map((mod) => {
            const safeEmbed = toSafeVideoEmbedUrl(mod.videoUrl);
            const signedAttachment = mod.attachmentKey
              ? buildSignedFileUrl(mod.attachmentKey, 900)
              : null;
            const skkVal =
              Math.round(jpToSkk("MANDIRI", mod.estimatedJp) * 100) / 100;

            return (
              <article
                key={mod.id}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <ModuleViewBeacon
                  moduleId={mod.id}
                  alreadyViewed={viewedModIds.has(mod.id) || completedModIds.has(mod.id)}
                />
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div>
                    <span className="font-mono text-xs font-bold text-teal-700">
                      Bab #{mod.orderIndex} • Mandiri {mod.estimatedJp} JP ({skkVal}{" "}
                      SKK)
                    </span>
                    <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-slate-500">{mod.summary}</p>
                  </div>

                  <ModuleToggleButton
                    moduleId={mod.id}
                    initialCompleted={completedModIds.has(mod.id)}
                  />
                </div>

                {/* Isi Teks Materi */}
                <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                  {mod.content}
                </div>

                {/* Lampiran PDF (Baca Inline / Unduh Hemat Kuota) */}
                {mod.attachmentName && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                      <FileText className="h-4 w-4 text-navy-900" />
                      {mod.attachmentName}
                    </span>
                    {signedAttachment ? (
                      <a
                        href={signedAttachment}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-navy-50 px-3 font-semibold text-navy-900 hover:bg-navy-100"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Baca / Unduh Materi
                      </a>
                    ) : (
                      <span className="text-slate-400">
                        Lampiran referensi cetak kelas
                      </span>
                    )}
                  </div>
                )}

                {/* Lazy Video Embed */}
                {mod.videoUrl && safeEmbed && (
                  <LazyVideoPlayer
                    embedUrl={safeEmbed}
                    originalUrl={mod.videoUrl}
                    title={mod.title}
                  />
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Bagian 2: Tugas & Projek P5 */}
      <section id="tugas" className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
          <ClipboardList className="h-5 w-5 text-amber-600" />
          Tugas & Projek P5 Mata Pelajaran Ini
        </h2>

        {tasks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
            Belum ada tugas aktif pada mata pelajaran ini.
          </div>
        ) : (
          <div className="space-y-4">
            {tasks.map((t) => (
              <StudentSubmissionCard key={t.id} task={t} />
            ))}
          </div>
        )}
      </section>

      {/* Bagian 3: Forum Diskusi Modul */}
      <ForumThreadSection
        teachingAssignmentId={ta.id}
        currentUserId={session.userId}
        canModerateAll={false}
        modules={ta.modules.map((m) => ({ id: m.id, title: m.title }))}
        threads={threads}
      />
    </div>
  );
}
