import { getRequestOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pickActiveEnrollment } from "@/lib/skk";
import { generateQrDataUri } from "@/lib/qr";
import {
  AdminDokumenManager,
  type AdminDocItem,
} from "@/components/AdminDokumenManager";

export const dynamic = "force-dynamic";

export default async function AdminDokumenPage() {
  const [documents, students] = await Promise.all([
    prisma.digitalDocument.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.studentProfile.findMany({
      include: {
        user: { select: { name: true } },
        enrollments: {
          where: { status: "AKTIF" },
          include: {
            classroom: {
              select: { name: true, academicYear: { select: { isActive: true } } },
            },
          },
        },
      },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const origin = await getRequestOrigin();
  const items: AdminDocItem[] = documents.map((d) => ({
    id: d.id,
    docType: d.docType,
    docNumber: d.docNumber,
    verifyCode: d.verifyCode,
    title: d.title,
    recipientName: d.recipientName,
    recipientNisn: d.recipientNisn,
    programName: d.programName,
    academicPeriod: d.academicPeriod,
    status: d.status,
    requestedByStudent: d.requestedByStudent,
    requestNote: d.requestNote,
    rejectionNote: d.rejectionNote,
    approvedBy: d.approvedBy,
    qrDataUri: generateQrDataUri(`${origin}/verifikasi/${d.verifyCode}`),
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Layanan Akademik & Tanda Tangan QR
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          E-Rapor Kesetaraan & Surat Digital Resmi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Terbitkan Surat Keterangan Aktif, SKL, Sertifikat Keterampilan, atau
          kompilasi E-Rapor PDF lengkap dengan QR Code verifikasi publik.
        </p>
      </div>

      <AdminDokumenManager
        documents={items}
        students={students.map((s) => ({
          id: s.id,
          name: s.user.name,
          nisn: s.nisn,
          classroomName:
            pickActiveEnrollment(s.enrollments)?.classroom.name ??
            "Belum masuk rombel",
        }))}
      />
    </div>
  );
}
