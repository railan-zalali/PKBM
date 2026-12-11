import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId, formatRupiah } from "@/lib/skk";
import { buildReceiptPdf, type InstitutionHeaderInfo } from "@/lib/pdf";

export async function GET(
  _request: Request,
  context: { params: Promise<{ invoiceId: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { invoiceId } = await context.params;
  const [institution, invoice] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { student: { include: { user: true } } },
    }),
  ]);

  if (!invoice || invoice.status !== "PAID") {
    return NextResponse.json(
      { error: "Kuitansi hanya tersedia untuk tagihan berstatus LUNAS." },
      { status: 404 },
    );
  }

  const isStaff = session.role === "ADMIN" || session.role === "KEPALA_PKBM";
  const isOwner =
    session.role === "WARGA_BELAJAR" &&
    invoice.student.userId === session.userId;

  if (!isStaff && !isOwner) {
    return NextResponse.json({ error: "Akses kuitansi ditolak." }, { status: 403 });
  }

  const instInfo: InstitutionHeaderInfo = {
    name: institution?.name ?? "PKBM Tunas Mandiri",
    npsn: institution?.npsn ?? "P9984210",
    accreditation: institution?.accreditation ?? "A (Unggul)",
    accreditationNumber:
      institution?.accreditationNumber ?? "SK BAN-PDM No. 142/BAN-PDM/SK/2024",
    operationalPermit:
      institution?.operationalPermit ?? "421.9/088/Disdik-PNF/2021",
    principalName: institution?.principalName ?? "Drs. Hendra Wijaya, M.Pd.",
    address: institution?.address ?? "Jl. Pendidikan Raya No. 45, Kota Bandung",
    phone: institution?.phone ?? "(022) 720-4812",
    email: institution?.email ?? "halo@pkbmtunasmandiri.sch.id",
  };

  const receiptNo = invoice.receiptNumber ?? `KWT-${invoice.id.slice(-6).toUpperCase()}`;
  const pdfBuf = buildReceiptPdf({
    institution: instInfo,
    receiptNumber: receiptNo,
    studentName: invoice.student.user.name,
    nisn: invoice.student.nisn,
    invoiceTitle: invoice.title,
    period: invoice.period,
    amountFormatted: formatRupiah(invoice.amount),
    paidAtLabel: invoice.paidAt ? formatDateId(invoice.paidAt) : formatDateId(new Date()),
    verifiedBy: invoice.verifiedBy ?? "Operator PKBM",
  });

  return new NextResponse(new Uint8Array(pdfBuf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Kuitansi-${receiptNo}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
