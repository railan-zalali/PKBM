import { redirect } from "next/navigation";
import { getRequestOrigin, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId, pickActiveEnrollment } from "@/lib/skk";
import { generateQrDataUri } from "@/lib/qr";
import {
  SiswaDokumenClient,
  type StudentDocItem,
} from "@/components/SiswaDokumenClient";

export const dynamic = "force-dynamic";

export default async function SiswaDokumenPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const [institution, student] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.studentProfile.findUnique({
      where: { userId: session.userId },
      include: {
        user: true,
        digitalDocuments: { orderBy: { createdAt: "desc" } },
        enrollments: {
          where: { status: "AKTIF" },
          include: {
            classroom: { include: { program: true, academicYear: true } },
          },
        },
      },
    }),
  ]);

  if (!student) redirect("/masuk");

  const origin = await getRequestOrigin();
  const activeRoom = pickActiveEnrollment(student.enrollments)?.classroom;
  const docs: StudentDocItem[] = student.digitalDocuments.map((d) => ({
    id: d.id,
    docType: d.docType,
    docNumber: d.docNumber,
    verifyCode: d.verifyCode,
    title: d.title,
    academicPeriod: d.academicPeriod,
    status: d.status,
    rejectionNote: d.rejectionNote,
    approvedAtLabel: d.approvedAt ? formatDateId(d.approvedAt) : null,
    qrDataUri: generateQrDataUri(`${origin}/verifikasi/${d.verifyCode}`),
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Identitas & Dokumen Resmi
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Kartu Warga Belajar & Surat Keterangan Digital
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Unduh Surat Keterangan Aktif, SKL, E-Rapor, atau Sertifikat ber-QR Code
          yang telah disahkan Kepala PKBM.
        </p>
      </div>

      <SiswaDokumenClient
        studentCard={{
          institutionName: institution?.name ?? "PKBM Tunas Mandiri",
          npsn: institution?.npsn ?? "P9984210",
          name: student.user.name,
          nisn: student.nisn,
          birthInfo: `${student.birthPlace}, ${student.birthDate}`,
          programLabel: activeRoom?.name ?? "Warga Belajar Aktif",
          fundingLabel:
            student.fundingType === "BOP_GRATIS"
              ? "Subsidi BOP Kesetaraan"
              : "Jalur Mandiri",
          cardQrDataUri: generateQrDataUri(
            `PKBM:${institution?.npsn ?? "P9984210"}|NISN:${student.nisn}`,
          ),
        }}
        documents={docs}
      />
    </div>
  );
}
