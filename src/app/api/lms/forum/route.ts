import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createForumSchema = z.object({
  teachingAssignmentId: z.string().min(1),
  moduleId: z.string().optional().nullable(),
  parentId: z.string().optional().nullable(),
  content: z
    .string()
    .trim()
    .min(3, "Pesan diskusi minimal 3 karakter")
    .max(2000, "Pesan diskusi maksimal 2000 karakter"),
});

async function canAccessClassForum(
  userId: string,
  role: string,
  teachingAssignmentId: string,
): Promise<boolean> {
  if (role === "ADMIN") return true;

  if (role === "TUTOR") {
    const match = await prisma.teachingAssignment.findFirst({
      where: { id: teachingAssignmentId, tutor: { userId } },
      select: { id: true },
    });
    return Boolean(match);
  }

  if (role === "WARGA_BELAJAR") {
    const match = await prisma.teachingAssignment.findFirst({
      where: {
        id: teachingAssignmentId,
        classroom: {
          enrollments: {
            some: { status: "AKTIF", student: { userId } },
          },
        },
      },
      select: { id: true },
    });
    return Boolean(match);
  }

  return false;
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createForumSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Isi diskusi tidak valid." },
      { status: 400 },
    );
  }

  const allowed = await canAccessClassForum(
    session.userId,
    session.role,
    parsed.data.teachingAssignmentId,
  );
  if (!allowed) {
    return NextResponse.json(
      { error: "Anda tidak terdaftar pada kelas diskusi ini." },
      { status: 403 },
    );
  }

  let resolvedModuleId = parsed.data.moduleId || null;

  if (parsed.data.parentId) {
    const parent = await prisma.forumPost.findFirst({
      where: {
        id: parsed.data.parentId,
        teachingAssignmentId: parsed.data.teachingAssignmentId,
        parentId: null,
      },
      select: { id: true, moduleId: true },
    });
    if (!parent) {
      return NextResponse.json(
        { error: "Topik diskusi induk tidak ditemukan." },
        { status: 404 },
      );
    }
    resolvedModuleId = parent.moduleId;
  } else if (resolvedModuleId) {
    const mod = await prisma.learningModule.findFirst({
      where: {
        id: resolvedModuleId,
        teachingAssignmentId: parsed.data.teachingAssignmentId,
      },
      select: { id: true },
    });
    if (!mod) {
      return NextResponse.json({ error: "Modul tidak valid." }, { status: 400 });
    }
  }

  const post = await prisma.forumPost.create({
    data: {
      teachingAssignmentId: parsed.data.teachingAssignmentId,
      moduleId: resolvedModuleId,
      parentId: parsed.data.parentId || null,
      authorId: session.userId,
      content: parsed.data.content,
    },
  });

  return NextResponse.json({ ok: true, post }, { status: 201 });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const postId = searchParams.get("postId");
  if (!postId) {
    return NextResponse.json({ error: "postId wajib diisi." }, { status: 400 });
  }

  const post = await prisma.forumPost.findUnique({
    where: { id: postId },
    include: { teachingAssignment: { include: { tutor: true } } },
  });
  if (!post) {
    return NextResponse.json({ error: "Pesan tidak ditemukan." }, { status: 404 });
  }

  const isAuthor = post.authorId === session.userId;
  const isClassTutor =
    session.role === "TUTOR" &&
    post.teachingAssignment.tutor.userId === session.userId;
  const isAdmin = session.role === "ADMIN";

  if (!isAuthor && !isClassTutor && !isAdmin) {
    return NextResponse.json(
      { error: "Anda tidak berhak menghapus pesan diskusi ini." },
      { status: 403 },
    );
  }

  await prisma.forumPost.delete({ where: { id: postId } });
  return NextResponse.json({ ok: true });
}
