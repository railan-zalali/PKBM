import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";
import { buildSignedFileUrl } from "@/lib/storage";
import {
  TutorModulManager,
  type TutorClassData,
} from "@/components/TutorModulManager";

export const dynamic = "force-dynamic";

export default async function TutorModulPage({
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
          modules: {
            orderBy: { orderIndex: "asc" },
            include: { _count: { select: { progress: true } } },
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
      },
    },
  });

  if (!tutor) redirect("/masuk");

  const classes: TutorClassData[] = tutor.teachingSubjects.map((ta) => ({
    id: ta.id,
    classroomName: ta.classroom.name,
    subjectName: ta.subject.name,
    targetSkk: ta.subject.targetSkk,
    studentCount: ta.classroom._count.enrollments,
    modules: ta.modules.map((m) => ({
      id: m.id,
      title: m.title,
      summary: m.summary,
      content: m.content,
      videoUrl: m.videoUrl,
      attachmentName: m.attachmentName,
      attachmentUrl: m.attachmentKey
        ? buildSignedFileUrl(m.attachmentKey, 900)
        : null,
      estimatedJp: m.estimatedJp,
      orderIndex: m.orderIndex,
      isPublished: m.isPublished,
      completedCount: m._count.progress,
    })),
    threads: ta.forumPosts.map((p) => ({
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
    })),
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Materi Mandiri & Interaksi Kelas
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Manajemen Modul & Forum Diskusi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Susun modul per bab, unggah PDF lampiran, sematkan video YouTube/Google
          Drive, dan fasilitasi tanya-jawab warga belajar.
        </p>
      </div>

      <TutorModulManager
        classes={classes}
        initialClassId={params.kelas ?? classes[0]?.id ?? ""}
        currentUserId={session.userId}
      />
    </div>
  );
}
