import { prisma } from "@/lib/prisma";
import { getPpdbDocLabel } from "@/lib/storage";
import {
  AdminPpdbManager,
  type AdminPpdbItem,
  type AdminWaveItem,
} from "@/components/AdminPpdbManager";

export const dynamic = "force-dynamic";

export default async function AdminPpdbPage() {
  const [applications, waves, classrooms] = await Promise.all([
    prisma.ppdbApplication.findMany({
      orderBy: { createdAt: "desc" },
      include: { documents: { orderBy: { uploadedAt: "asc" } } },
    }),
    prisma.ppdbWave.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { applications: true } } },
    }),
    prisma.classroom.findMany({
      include: { program: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedApps: AdminPpdbItem[] = applications.map((a) => ({
    id: a.id,
    regCode: a.regCode,
    fullName: a.fullName,
    nik: a.nik,
    nisn: a.nisn,
    birthPlace: a.birthPlace,
    birthDate: a.birthDate,
    motherName: a.motherName,
    phone: a.phone,
    email: a.email,
    address: a.address,
    guardianName: a.guardianName,
    guardianPhone: a.guardianPhone,
    occupation: a.occupation,
    programCode: a.programCode,
    entryType: a.entryType,
    fundingRequest: a.fundingRequest,
    previousSchool: a.previousSchool,
    documentsSummary: a.documentsSummary,
    status: a.status,
    reviewNotes: a.reviewNotes,
    convertedStudentId: a.convertedStudentId,
    createdAt: a.createdAt.toISOString(),
    documents: a.documents.map((d) => ({
      id: d.id,
      docType: d.docType,
      label: getPpdbDocLabel(d.docType),
      fileKey: d.fileKey,
      fileName: d.fileName,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      status: d.status,
      reviewNote: d.reviewNote,
      previewUrl: `/api/files/${d.fileKey
        .split("/")
        .map((seg) => encodeURIComponent(seg))
        .join("/")}`,
    })),
  }));

  const serializedWaves: AdminWaveItem[] = waves.map((w) => ({
    id: w.id,
    name: w.name,
    academicYear: w.academicYear,
    startDate: w.startDate,
    endDate: w.endDate,
    quota: w.quota,
    isOpen: w.isOpen,
    announcement: w.announcement,
    applicationCount: w._count.applications,
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Operasional Penerimaan Peserta Didik Baru
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Verifikasi PPDB, Berkas Privat & Konversi Warga Belajar
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tinjau berkas syarat secara berdampingan, minta revisi spesifik jika
          buram, atau langsung aktifkan akun LMS & Rombel dalam satu klik.
        </p>
      </div>

      <AdminPpdbManager
        applications={serializedApps}
        waves={serializedWaves}
        classrooms={classrooms.map((c) => ({
          id: c.id,
          name: c.name,
          programCode: c.program.code,
          programName: c.program.name,
        }))}
      />
    </div>
  );
}
