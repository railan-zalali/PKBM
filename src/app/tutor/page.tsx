import { redirect } from "next/navigation";
import { BookOpen, Users, CalendarClock } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function TutorDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: {
      user: true,
      waliClassrooms: { include: { _count: { select: { enrollments: true } } } },
      teachingSubjects: {
        include: {
          subject: true,
          classroom: { include: { _count: { select: { enrollments: true } } } },
          modules: { orderBy: { orderIndex: "asc" } },
          sessions: { orderBy: { scheduledAt: "asc" } },
        },
      },
    },
  });

  if (!tutor) redirect("/masuk");

  const totalModules = tutor.teachingSubjects.reduce(
    (sum, ta) => sum + ta.modules.length,
    0,
  );
  const totalSessions = tutor.teachingSubjects.reduce(
    (sum, ta) => sum + ta.sessions.length,
    0,
  );

  const navItems = [
    { id: "dashboard", label: "Dashboard Tutor", href: "#ringkasan" },
    {
      id: "kelas",
      label: "Rombel & Mapel Ampuan",
      href: "#ampuan",
      badge: String(tutor.teachingSubjects.length),
    },
    {
      id: "sesi",
      label: "Jadwal & Kode Presensi",
      href: "#sesi",
      badge: String(totalSessions),
    },
    { id: "wali", label: "Menu Wali Rombel", href: "#wali" },
  ];

  return (
    <PortalShell
      roleTitle="Portal Tutor & Wali Rombel"
      userName={tutor.user.name}
      userSubtitle={tutor.specialization}
      navItems={navItems}
      activeId="dashboard"
    >
      <section id="ringkasan" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <BookOpen className="h-4 w-4 text-navy-900" />
            Mapel Ampuan
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-navy-900">
            {tutor.teachingSubjects.length} Kelas
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <CalendarClock className="h-4 w-4 text-teal-700" />
            Modul & Sesi Terjadwal
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {totalModules} Modul • {totalSessions} Sesi
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Users className="h-4 w-4 text-amber-600" />
            Tugas Wali Rombel
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            {tutor.waliClassrooms.length} Rombel
          </p>
        </div>
      </section>

      <section id="ampuan" className="space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Rombel, Mata Pelajaran & Modul Ampuan
        </h2>
        {tutor.teachingSubjects.map((ta) => (
          <div
            key={ta.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-teal-700">
                  {ta.classroom.name}
                </p>
                <h3 className="font-display text-base font-bold text-slate-900">
                  {ta.subject.name}
                </h3>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {ta.classroom._count.enrollments} Warga Belajar • Target{" "}
                {ta.subject.targetSkk} SKK
              </span>
            </div>

            <div className="mt-4 space-y-2">
              {ta.modules.map((mod) => (
                <div
                  key={mod.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs"
                >
                  <span className="font-semibold text-slate-800">{mod.title}</span>
                  <span className="text-slate-500">
                    Mandiri {mod.estimatedJp} JP •{" "}
                    {mod.isPublished ? "Terbit" : "Draft"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section id="sesi" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Jadwal Sesi Blended & Kode Presensi SKK
        </h2>
        <div className="mt-4 space-y-3">
          {tutor.teachingSubjects.flatMap((ta) =>
            ta.sessions.map((sess) => (
              <div
                key={sess.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{sess.title}</p>
                  <p className="text-xs text-slate-500">
                    {ta.subject.name} • {sess.mode.replace("_", " ")} (
                    {sess.durationJp} JP) • {formatDateId(sess.scheduledAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-navy-50 px-3 py-2 text-right">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Kode Presensi
                  </p>
                  <p className="font-mono text-sm font-bold text-navy-900">
                    {sess.attendanceCode ?? "MANUAL"}
                  </p>
                </div>
              </div>
            )),
          )}
        </div>
      </section>

      <section id="wali" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Rombel Perwalian
        </h2>
        <div className="mt-3 space-y-2">
          {tutor.waliClassrooms.map((rombel) => (
            <div
              key={rombel.id}
              className="flex items-center justify-between rounded-xl bg-slate-50 p-4 text-sm"
            >
              <span className="font-bold text-slate-900">{rombel.name}</span>
              <span className="text-xs font-semibold text-teal-700">
                {rombel._count.enrollments} Warga Belajar Aktif
              </span>
            </div>
          ))}
        </div>
      </section>
    </PortalShell>
  );
}
