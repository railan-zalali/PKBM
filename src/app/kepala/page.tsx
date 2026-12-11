import { redirect } from "next/navigation";
import { Award, FileCheck2, Users, Wallet } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatRupiah } from "@/lib/skk";
import { generateQrDataUri } from "@/lib/qr";
import { PortalShell } from "@/components/PortalShell";
import { KepalaApprovalList } from "@/components/KepalaApprovalList";

export const dynamic = "force-dynamic";

export default async function KepalaDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "KEPALA_PKBM") redirect("/masuk");

  const [institution, documents, students, tutorCount, invoices, programs] =
    await Promise.all([
      prisma.institutionSetting.findUnique({ where: { id: "default" } }),
      prisma.digitalDocument.findMany({
        where: { status: { not: "DRAFT_REQUEST" } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.studentProfile.findMany({
        where: { status: "AKTIF" },
        select: { fundingType: true },
      }),
      prisma.tutorProfile.count(),
      prisma.invoice.findMany({
        select: { amount: true, status: true },
      }),
      prisma.program.findMany({
        include: {
          _count: { select: { classrooms: true, subjects: true } },
        },
      }),
    ]);

  const pendingDocs = documents.filter(
    (d) => d.status === "PENDING_APPROVAL",
  ).length;
  const bopCount = students.filter((s) => s.fundingType === "BOP_GRATIS").length;
  const paidKas = invoices
    .filter((i) => i.status === "PAID")
    .reduce((s, i) => s + i.amount, 0);

  const navItems = [
    {
      id: "dashboard",
      label: "Dashboard Eksekutif",
      shortLabel: "Eksekutif",
      href: "#ringkasan",
      icon: "dashboard" as const,
    },
    {
      id: "approval",
      label: "Approval Rapor & Surat",
      shortLabel: "Approval",
      href: "#approval",
      icon: "check" as const,
      badge: String(pendingDocs),
    },
    {
      id: "program",
      label: "Mutu & Akreditasi",
      shortLabel: "Mutu",
      href: "#program",
      icon: "akademik" as const,
    },
  ];

  return (
    <PortalShell
      institutionName={institution?.name ?? "PKBM Tunas Mandiri"}
      roleTitle="Portal Kepala PKBM"
      userName={session.name}
      userSubtitle="Monitoring Eksekutif, Kas SPP/BOP & Pengesahan Dokumen QR"
      navItems={navItems}
      activeId="dashboard"
    >
      <section id="ringkasan" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Users className="h-4 w-4 text-navy-900" />
            Warga Belajar Aktif
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-navy-900">
            {students.length}
          </p>
          <p className="text-xs text-slate-500">
            {bopCount} BOP Gratis • {students.length - bopCount} Mandiri
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Award className="h-4 w-4 text-teal-700" />
            Tutor & Fasilitator
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {tutorCount}
          </p>
          <p className="text-xs text-slate-500">Pengampu Mapel & P5</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Wallet className="h-4 w-4 text-emerald-700" />
            Kas SPP Terverifikasi
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-emerald-700">
            {formatRupiah(paidKas)}
          </p>
          <p className="text-xs text-slate-500">Jalur Mandiri Terbayar</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <FileCheck2 className="h-4 w-4 text-amber-600" />
            Menunggu TTD QR
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-amber-600">
            {pendingDocs} Dokumen
          </p>
          <p className="text-xs text-slate-500">E-Rapor & Surat Resmi</p>
        </div>
      </section>

      <section id="approval" className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Pengesahan E-Rapor & Surat Keterangan Digital (Tanda Tangan QR)
          </h2>
          <p className="text-xs text-slate-500">
            Dokumen yang disetujui langsung terkunci (immutable), berstatus SAH,
            dan dapat diverifikasi publik di /verifikasi/[kode].
          </p>
        </div>
        <KepalaApprovalList
          documents={documents.map((d) => ({
            ...d,
            qrDataUri: generateQrDataUri(`/verifikasi/${d.verifyCode}`),
          }))}
        />
      </section>

      <section
        id="program"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="font-display text-lg font-bold text-slate-900">
          Ringkasan Program Kesetaraan & Kesiapan Akreditasi BAN-PDM
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {programs.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <p className="font-display text-sm font-bold text-slate-900">
                {p.name} ({p.equivalentLevel})
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {p.phases} • {p._count.classrooms} Rombel • {p._count.subjects}{" "}
                Mapel Kurikulum Merdeka
              </p>
            </div>
          ))}
        </div>
      </section>
    </PortalShell>
  );
}
