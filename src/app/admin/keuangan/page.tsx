import { prisma } from "@/lib/prisma";
import { formatRupiah, pickActiveEnrollment } from "@/lib/skk";
import { buildSignedFileUrl } from "@/lib/storage";
import {
  AdminKeuanganManager,
  type AdminInvoiceItem,
  type StudentFundingRow,
} from "@/components/AdminKeuanganManager";

export const dynamic = "force-dynamic";

export default async function AdminKeuanganPage() {
  const [invoices, students, programs] = await Promise.all([
    prisma.invoice.findMany({
      include: {
        student: {
          include: {
            user: { select: { name: true } },
            enrollments: {
              where: { status: "AKTIF" },
              include: {
                classroom: {
                  include: { academicYear: { select: { isActive: true } } },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.studentProfile.findMany({
      where: { status: "AKTIF" },
      include: {
        user: { select: { name: true } },
        enrollments: {
          where: { status: "AKTIF" },
          include: {
            classroom: {
              include: { academicYear: { select: { isActive: true } } },
            },
          },
        },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.program.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { code: true, name: true },
    }),
  ]);

  const paidTotal = invoices
    .filter((i) => i.status === "PAID")
    .reduce((acc, i) => acc + i.amount, 0);
  const unpaidTotal = invoices
    .filter((i) => i.status === "UNPAID" || i.status === "WAITING_VERIFICATION")
    .reduce((acc, i) => acc + i.amount, 0);
  const waitingCount = invoices.filter(
    (i) => i.status === "WAITING_VERIFICATION",
  ).length;
  const bopStudentCount = students.filter(
    (s) => s.fundingType === "BOP_GRATIS",
  ).length;

  const serializedInvoices: AdminInvoiceItem[] = invoices.map((inv) => ({
    id: inv.id,
    studentId: inv.studentId,
    studentName: inv.student.user.name,
    nisn: inv.student.nisn,
    classroomName:
      pickActiveEnrollment(inv.student.enrollments)?.classroom.name ??
      "Belum masuk rombel",
    fundingType: inv.student.fundingType,
    title: inv.title,
    period: inv.period,
    amount: inv.amount,
    amountLabel: formatRupiah(inv.amount),
    dueDate: inv.dueDate,
    status: inv.status,
    proofNote: inv.proofNote,
    proofFileName: inv.proofFileName,
    proofMimeType: inv.proofMimeType,
    proofPreviewUrl: inv.proofFileKey
      ? buildSignedFileUrl(inv.proofFileKey, 900)
      : null,
    rejectionReason: inv.rejectionReason,
    receiptNumber: inv.receiptNumber,
  }));

  const studentRows: StudentFundingRow[] = students.map((s) => ({
    id: s.id,
    name: s.user.name,
    nisn: s.nisn,
    classroomName: pickActiveEnrollment(s.enrollments)?.classroom.name ?? "-",
    fundingType: s.fundingType,
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Keuangan Pendidikan Kesetaraan
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Manajemen SPP Mandiri & Subsidi BOP
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola kuota bebas biaya BOP, terbitkan tagihan SPP massal jalur Mandiri,
          verifikasi bukti transfer, dan unduh laporan Excel.
        </p>
      </div>

      <AdminKeuanganManager
        invoices={serializedInvoices}
        students={studentRows}
        programs={programs}
        stats={{
          paidTotalLabel: formatRupiah(paidTotal),
          unpaidTotalLabel: formatRupiah(unpaidTotal),
          waitingCount,
          bopStudentCount,
          mandiriStudentCount: students.length - bopStudentCount,
        }}
      />
    </div>
  );
}
