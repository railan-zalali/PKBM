import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PortalShell, type PortalNavItem } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/masuk");

  const [institution, pendingPpdbCount, waitingPaymentsCount, docRequestCount] =
    await Promise.all([
      prisma.institutionSetting.findUnique({ where: { id: "default" } }),
      prisma.ppdbApplication.count({
        where: { status: { in: ["BARU", "PERLU_PERBAIKAN"] } },
      }),
      prisma.invoice.count({
        where: { status: "WAITING_VERIFICATION" },
      }),
      prisma.digitalDocument.count({
        where: { status: "DRAFT_REQUEST" },
      }),
    ]);

  const navItems: PortalNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard Operasional",
      shortLabel: "Beranda",
      href: "/admin",
      icon: "dashboard",
      exact: true,
    },
    {
      id: "ppdb",
      label: "PPDB & Verifikasi",
      shortLabel: "PPDB",
      href: "/admin/ppdb",
      icon: "ppdb",
      badge: String(pendingPpdbCount),
    },
    {
      id: "keuangan",
      label: "Keuangan SPP & BOP",
      shortLabel: "Keuangan",
      href: "/admin/keuangan",
      icon: "wallet",
      badge: String(waitingPaymentsCount),
    },
    {
      id: "dokumen",
      label: "E-Rapor & Surat QR",
      shortLabel: "Surat/QR",
      href: "/admin/dokumen",
      icon: "check",
      badge: String(docRequestCount),
    },
    {
      id: "dapodik",
      label: "Ekspor Bantu Dapodik",
      shortLabel: "Dapodik",
      href: "/admin/dapodik",
      icon: "users",
    },
    {
      id: "akademik",
      label: "Data Induk Akademik",
      shortLabel: "Akademik",
      href: "/admin/akademik",
      icon: "akademik",
    },
    {
      id: "cms",
      label: "CMS Website Publik",
      shortLabel: "CMS Web",
      href: "/admin/cms",
      icon: "cms",
    },
    {
      id: "pengaturan",
      label: "Pengaturan & Audit Log",
      shortLabel: "Pengaturan",
      href: "/admin/pengaturan",
      icon: "users",
    },
  ];

  return (
    <PortalShell
      institutionName={institution?.name ?? "PKBM Tunas Mandiri"}
      roleTitle="Portal Admin / Operator PKBM"
      userName={session.name}
      userSubtitle="Operasional PPDB, SPP/BOP, E-Rapor, Dapodik & CMS"
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
