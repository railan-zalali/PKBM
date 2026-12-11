import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PortalShell, type PortalNavItem } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function TutorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const [institution, tutor] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.tutorProfile.findUnique({
      where: { userId: session.userId },
      include: {
        user: true,
        _count: { select: { waliClassrooms: true } },
      },
    }),
  ]);

  if (!tutor) redirect("/masuk");

  const [ungradedCount, pendingEssayAttempts] = await Promise.all([
    prisma.assignmentSubmission.count({
      where: {
        score: null,
        assignment: {
          teachingAssignment: { tutorId: tutor.id },
        },
      },
    }),
    prisma.examAttempt.count({
      where: {
        status: "SUBMITTED",
        exam: {
          teachingAssignment: { tutorId: tutor.id },
        },
      },
    }),
  ]);

  const navItems: PortalNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard Tutor",
      shortLabel: "Beranda",
      href: "/tutor",
      icon: "dashboard",
      exact: true,
    },
    {
      id: "modul",
      label: "Modul & Diskusi",
      shortLabel: "Modul",
      href: "/tutor/modul",
      icon: "book",
    },
    {
      id: "presensi",
      label: "Jadwal & Presensi SKK",
      shortLabel: "Presensi",
      href: "/tutor/presensi",
      icon: "calendar",
    },
    {
      id: "tugas",
      label: "Tugas & Quick Grader",
      shortLabel: "Tugas",
      href: "/tutor/tugas",
      icon: "ppdb",
      badge: String(ungradedCount),
    },
    {
      id: "ujian",
      label: "Bank Soal & CBT",
      shortLabel: "CBT",
      href: "/tutor/ujian",
      icon: "cbt",
      badge: String(pendingEssayAttempts),
    },
    {
      id: "nilai",
      label: "Rekap Nilai & SKK",
      shortLabel: "Nilai",
      href: "/tutor/nilai",
      icon: "check",
    },
    ...(tutor._count.waliClassrooms > 0
      ? [
          {
            id: "wali",
            label: "Wali Rombel & E-Rapor",
            shortLabel: "Wali",
            href: "/tutor/wali-rombel",
            icon: "users" as const,
            badge: String(tutor._count.waliClassrooms),
          },
        ]
      : []),
    {
      id: "kelas",
      label: "Monitoring Rombel",
      shortLabel: "Rombel",
      href: "/tutor/kelas",
      icon: "akademik",
    },
    {
      id: "profil",
      label: "Profil & Kata Sandi",
      shortLabel: "Profil",
      href: "/tutor/profil",
      icon: "users",
    },
  ];

  return (
    <PortalShell
      institutionName={institution?.name ?? "PKBM Tunas Mandiri"}
      roleTitle="Portal Tutor & Wali Rombel"
      userName={tutor.user.name}
      userSubtitle={tutor.specialization}
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
