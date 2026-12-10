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

  const [institution, pendingPpdbCount] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.ppdbApplication.count({
      where: { status: { in: ["BARU", "PERLU_PERBAIKAN"] } },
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
  ];

  return (
    <PortalShell
      institutionName={institution?.name ?? "PKBM Tunas Mandiri"}
      roleTitle="Portal Admin / Operator PKBM"
      userName={session.name}
      userSubtitle="Operasional PPDB, Akademik, CMS & Dapodik"
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
