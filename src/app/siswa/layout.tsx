import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pickActiveEnrollment } from "@/lib/skk";
import { PortalShell, type PortalNavItem } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function SiswaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const now = new Date();
  const [institution, student] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.studentProfile.findUnique({
      where: { userId: session.userId },
      include: {
        user: true,
        enrollments: {
          where: { status: "AKTIF" },
          include: {
            classroom: {
              include: {
                academicYear: true,
                teachingAssignments: {
                  include: {
                    assignments: { select: { id: true } },
                    exams: {
                      where: {
                        isPublished: true,
                        startAt: { lte: now },
                        endAt: { gte: now },
                      },
                      select: { id: true },
                    },
                  },
                },
              },
            },
          },
        },
        submissions: { select: { assignmentId: true } },
        examAttempts: {
          where: { status: { in: ["SUBMITTED", "GRADED"] } },
          select: { examId: true },
        },
        invoices: {
          where: { status: "UNPAID" },
          select: { id: true },
        },
      },
    }),
  ]);

  if (!student) redirect("/masuk");

  const activeClassroom = pickActiveEnrollment(student.enrollments)?.classroom;
  const submittedIds = new Set(student.submissions.map((s) => s.assignmentId));
  const finishedExamIds = new Set(student.examAttempts.map((a) => a.examId));

  const pendingTaskCount = (activeClassroom?.teachingAssignments ?? [])
    .flatMap((ta) => ta.assignments)
    .filter((a) => !submittedIds.has(a.id)).length;

  const openExamCount = (activeClassroom?.teachingAssignments ?? [])
    .flatMap((ta) => ta.exams)
    .filter((e) => !finishedExamIds.has(e.id)).length;

  const navItems: PortalNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard Belajar",
      shortLabel: "Beranda",
      href: "/siswa",
      icon: "dashboard",
      exact: true,
    },
    {
      id: "kelas",
      label: "Kelas & Modul Saya",
      shortLabel: "Kelas",
      href: "/siswa/kelas",
      icon: "book",
    },
    {
      id: "jadwal",
      label: "Jadwal & Presensi",
      shortLabel: "Jadwal",
      href: "/siswa/jadwal",
      icon: "calendar",
    },
    {
      id: "ujian",
      label: "Ujian Online (CBT)",
      shortLabel: "Ujian",
      href: "/siswa/ujian",
      icon: "cbt",
      badge: String(openExamCount),
    },
    {
      id: "rapor",
      label: "Nilai, SKK & E-Rapor",
      shortLabel: "Rapor",
      href: "/siswa/rapor",
      icon: "check",
    },
    {
      id: "projek",
      label: "Tugas & Projek P5",
      shortLabel: "Tugas/P5",
      href: "/siswa/projek",
      icon: "akademik",
      badge: String(pendingTaskCount),
    },
    {
      id: "keuangan",
      label: "SPP & Subsidi BOP",
      shortLabel: "Biaya",
      href: "/siswa/keuangan",
      icon: "wallet",
      badge: String(student.invoices.length),
    },
    {
      id: "dokumen",
      label: "Surat & Kartu Digital",
      shortLabel: "Surat",
      href: "/siswa/dokumen",
      icon: "ppdb",
    },
    {
      id: "profil",
      label: "Profil & Aplikasi PWA",
      shortLabel: "Profil",
      href: "/siswa/profil",
      icon: "users",
    },
  ];

  return (
    <PortalShell
      institutionName={institution?.name ?? "PKBM Tunas Mandiri"}
      roleTitle="Portal Warga Belajar (LMS)"
      userName={student.user.name}
      userSubtitle={`NISN ${student.nisn} • ${activeClassroom?.name ?? "Belum masuk rombel"}`}
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
