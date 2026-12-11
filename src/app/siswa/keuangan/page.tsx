import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId, formatRupiah } from "@/lib/skk";
import { buildSignedFileUrl } from "@/lib/storage";
import {
  SiswaKeuanganClient,
  type StudentInvoiceRow,
} from "@/components/SiswaKeuanganClient";

export const dynamic = "force-dynamic";

export default async function SiswaKeuanganPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const [institution, student] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.studentProfile.findUnique({
      where: { userId: session.userId },
      include: {
        user: true,
        invoices: { orderBy: { createdAt: "desc" } },
      },
    }),
  ]);

  if (!student) redirect("/masuk");

  const rows: StudentInvoiceRow[] = student.invoices.map((inv) => ({
    id: inv.id,
    title: inv.title,
    period: inv.period,
    amount: inv.amount,
    amountLabel: formatRupiah(inv.amount),
    dueDate: inv.dueDate,
    status: inv.status,
    proofNote: inv.proofNote,
    proofFileName: inv.proofFileName,
    proofPreviewUrl: inv.proofFileKey
      ? buildSignedFileUrl(inv.proofFileKey, 900)
      : null,
    rejectionReason: inv.rejectionReason,
    receiptNumber: inv.receiptNumber,
    paidAtLabel: inv.paidAt ? formatDateId(inv.paidAt) : null,
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Administrasi Pembiayaan Pendidikan
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Tagihan SPP, Subsidi BOP & Kuitansi Resmi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau status subsidi BOP atau unggah bukti pembayaran SPP untuk
          menerbitkan kuitansi resmi PDF.
        </p>
      </div>

      <SiswaKeuanganClient
        studentName={student.user.name}
        nisn={student.nisn}
        fundingType={student.fundingType}
        whatsappNumber={institution?.whatsapp ?? "6281234567890"}
        bankAccountInfo={
          institution?.bankAccountInfo ??
          "Bank BJB / BRI • 0124-8899-2026 a.n. Yayasan PKBM Tunas Mandiri"
        }
        invoices={rows}
      />
    </div>
  );
}
