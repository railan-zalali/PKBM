import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deletePrivateFile, savePrivateFile } from "@/lib/storage";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
  });
  if (!student) {
    return NextResponse.json(
      { error: "Profil warga belajar tidak ditemukan." },
      { status: 404 },
    );
  }

  let newFileKey: string | null = null;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let assignmentId = "";
    let answerText = "";
    let uploadFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      assignmentId = String(fd.get("assignmentId") ?? "").trim();
      answerText = String(fd.get("answerText") ?? "").trim();
      const f = fd.get("file");
      if (f instanceof File && f.size > 0) uploadFile = f;
    } else {
      const body = (await request.json()) as {
        assignmentId?: string;
        answerText?: string;
      };
      assignmentId = String(body.assignmentId ?? "").trim();
      answerText = String(body.answerText ?? "").trim();
    }

    if (!assignmentId) {
      return NextResponse.json(
        { error: "assignmentId wajib diisi." },
        { status: 400 },
      );
    }

    // Verify assignment belongs to an active enrollment of this student (IDOR guard)
    const assignment = await prisma.assignment.findFirst({
      where: {
        id: assignmentId,
        teachingAssignment: {
          classroom: {
            enrollments: {
              some: { studentId: student.id, status: "AKTIF" },
            },
          },
        },
      },
      select: { id: true },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "Tugas tidak ditemukan di kelas yang Anda ikuti." },
        { status: 404 },
      );
    }

    const existing = await prisma.assignmentSubmission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: student.id,
        },
      },
    });

    if (existing && existing.score !== null) {
      return NextResponse.json(
        { error: "Tugas ini sudah dinilai oleh Tutor dan tidak dapat diubah lagi." },
        { status: 400 },
      );
    }

    if (!answerText && !uploadFile && !existing?.fileKey) {
      return NextResponse.json(
        { error: "Isi jawaban teks atau unggah berkas foto/PDF tugas Anda." },
        { status: 400 },
      );
    }

    let fileKey = existing?.fileKey ?? null;
    let fileName = existing?.fileName ?? null;
    let mimeType = existing?.mimeType ?? null;
    let sizeBytes = existing?.sizeBytes ?? null;

    if (uploadFile) {
      const buffer = Buffer.from(await uploadFile.arrayBuffer());
      const saved = await savePrivateFile({
        folder: `submissions/${assignment.id}`,
        originalName: uploadFile.name,
        mimeType: uploadFile.type || "application/octet-stream",
        buffer,
      });
      newFileKey = saved.fileKey;
      fileKey = saved.fileKey;
      fileName = uploadFile.name;
      mimeType = uploadFile.type;
      sizeBytes = saved.sizeBytes;
    }

    const savedSubmission = await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: student.id,
        },
      },
      update: {
        answerText: answerText || null,
        fileKey,
        fileName,
        mimeType,
        sizeBytes,
        submittedAt: new Date(),
      },
      create: {
        assignmentId: assignment.id,
        studentId: student.id,
        answerText: answerText || null,
        fileKey,
        fileName,
        mimeType,
        sizeBytes,
      },
    });

    if (newFileKey && existing?.fileKey && existing.fileKey !== newFileKey) {
      await deletePrivateFile(existing.fileKey);
    }

    return NextResponse.json(
      { ok: true, submission: savedSubmission },
      { status: 201 },
    );
  } catch (err) {
    if (newFileKey) await deletePrivateFile(newFileKey);
    const msg =
      err instanceof Error ? err.message : "Gagal mengumpulkan tugas.";
    return NextResponse.json(
      { error: msg },
      { status: msg.includes("Format") || msg.includes("Ukuran") ? 400 : 500 },
    );
  }
}
