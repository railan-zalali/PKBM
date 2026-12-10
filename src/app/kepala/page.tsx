import { redirect } from "next/navigation";
import { Award, FileCheck2, Users, TrendingUp } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PortalShell } from "@/components/PortalShell";
import { KepalaApprovalList } from "@/components/KepalaApprovalList";

export const dynamic = "force-dynamic";

export default async function KepalaDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "KEPALA_PKBM") redirect("/masuk");

  const [documents, studentCount, tutorCount, ppdbCount, programs] =
    await Promise.all([
      prisma.digitalDocument.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.studentProfile.count({ where: { status: "AKTIF" } }),
      prisma.tutorProfile.count(),
      prisma.ppdbApplication.count(),
      prisma.program.findMany({
        include: {
          _count: { select: { classrooms: true, subjects: true } },
        },
      }),
    ]);

  const pendingDocs = documents.filter(
    (d) => d.status === "PENDING_APPROVAL",
  ).length;

  const navItems = [
    { id: "dashboard", label: "Dashboard Eksekutif", href: "#ringkasan" },
    {
      id: "approval",
      label: "Approval Rapor & Surat",
      href: "#approval",
      badge: String(pendingDocs),
    },
    { id: "program", label: "Monitoring Program", href: "#program" },
  ];

  return (
    <PortalShell
      roleTitle="Portal Kepala PKBM"
      userName={session.name}
      userSubtitle="Monitoring Eksekutif & Pengesahan Dokumen QR"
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
            {studentCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Award className="h-4 w-4 text-teal-700" />
            Tutor Aktif
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {tutorCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <TrendingUp className="h-4 w-4 text-amber-600" />
            Total Pendaftar PPDB
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {ppdbCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <FileCheck2 className="h-4 w-4 text-emerald-700" />
            Menunggu Pengesahan
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-amber-600">
            {pendingDocs} Dokumen
          </p>
        </div>
      </section>

      <section id="approval" className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Pengesahan E-Rapor & Surat Keterangan Digital (Tanda Tangan QR)
          </h2>
          <p className="text-xs text-slate-500">
            Dokumen yang disetujui langsung berstatus SAH dan dapat diverifikasi
            oleh masyarakat/instansi pada halaman /verifikasi.
          </p>
        </div>
        <KepalaApprovalList documents={documents} />
      </section>

      <section id="program" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Ringkasan Program Kesetaraan & Kesiapan Akreditasi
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
