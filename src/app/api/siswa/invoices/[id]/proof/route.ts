import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deletePrivateFile, savePrivateFile } from "@/lib/storage";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    select: { id: true, fundingType: true },
  });
  if (!student) {
    return NextResponse.json({ error: "Profil tidak ditemukan." }, { status: 404 });
  }

  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({
    where: { id, studentId: student.id },
  });
  if (!invoice) {
    return NextResponse.json({ error: "Tagihan tidak ditemukan." }, { status: 404 });
  }

  if (invoice.status === "PAID" || invoice.status === "WAIVED_BOP") {
    return NextResponse.json(
      { error: "Tagihan ini sudah lunas atau bebas biaya BOP." },
      { status: 400 },
    );
  }

  let newFileKey: string | null = null;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let proofNote = "";
    let uploadFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      proofNote = String(fd.get("proofNote") ?? "").trim();
      const f = fd.get("file");
      if (f instanceof File && f.size > 0) uploadFile = f;
    } else {
      const body = (await request.json()) as { proofNote?: string };
      proofNote = String(body.proofNote ?? "").trim();
    }

    if (!uploadFile && !invoice.proofFileKey && !proofNote) {
      return NextResponse.json(
        { error: "Unggah foto/PDF bukti transfer atau isi catatan pembayaran." },
        { status: 400 },
      );
    }

    let proofFileKey = invoice.proofFileKey;
    let proofFileName = invoice.proofFileName;
    let proofMimeType = invoice.proofMimeType;

    if (uploadFile) {
      const buffer = Buffer.from(await uploadFile.arrayBuffer());
      const saved = await savePrivateFile({
        folder: `payments/${student.id}`,
        originalName: uploadFile.name,
        mimeType: uploadFile.type || "application/octet-stream",
        buffer,
      });
      newFileKey = saved.fileKey;
      proofFileKey = saved.fileKey;
      proofFileName = uploadFile.name;
      proofMimeType = uploadFile.type;
    }

    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        status: "WAITING_VERIFICATION",
        proofNote: proofNote || "Bukti transfer diunggah oleh Warga Belajar.",
        proofFileKey,
        proofFileName,
        proofMimeType,
        proofUploadedAt: new Date(),
        rejectionReason: null,
      },
    });

    if (newFileKey && invoice.proofFileKey && invoice.proofFileKey !== newFileKey) {
      await deletePrivateFile(invoice.proofFileKey);
    }

    return NextResponse.json({ ok: true, invoice: updated });
  } catch (err) {
    if (newFileKey) await deletePrivateFile(newFileKey);
    const msg = err instanceof Error ? err.message : "Gagal mengunggah bukti transfer.";
    return NextResponse.json(
      { error: msg },
      { status: msg.includes("Format") || msg.includes("Ukuran") ? 400 : 500 },
    );
  }
}
