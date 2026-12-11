import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PortalShell, type PortalNavItem } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function KepalaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.role !== "KEPALA_PKBM") redirect("/masuk");

  const [institution, pendingDocs] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.digitalDocument.count({
      where: { status: "PENDING_APPROVAL" },
    }),
  ]);

  const navItems: PortalNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard Eksekutif",
      shortLabel: "Eksekutif",
      href: "/kepala",
      icon: "dashboard",
      exact: true,
    },
    {
      id: "akademik",
      label: "Monitoring Akademik & SKK",
      shortLabel: "Akademik",
      href: "/kepala/akademik",
      icon: "book",
    },
    {
      id: "keuangan",
      label: "Ringkasan Keuangan",
      shortLabel: "Keuangan",
      href: "/kepala/keuangan",
      icon: "wallet",
    },
    {
      id: "approval",
      label: "Approval Rapor & Surat",
      shortLabel: "Approval",
      href: "/kepala/approval",
      icon: "check",
      badge: String(pendingDocs),
    },
    {
      id: "laporan",
      label: "Laporan Akreditasi",
      shortLabel: "Akreditasi",
      href: "/kepala/laporan",
      icon: "akademik",
    },
  ];

  return (
    <PortalShell
      institutionName={institution?.name ?? "PKBM Tunas Mandiri"}
      roleTitle="Portal Kepala PKBM"
      userName={session.name}
      userSubtitle="Monitoring Eksekutif, Mutu BAN-PDM & Pengesahan QR"
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
