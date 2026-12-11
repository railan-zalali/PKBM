import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";
import { AdminPengaturanManager } from "@/components/AdminPengaturanManager";

export const dynamic = "force-dynamic";

export default async function AdminPengaturanPage() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/masuk");

  const [users, logs, correctionRequests] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        isActive: true,
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.auditLog.findMany({
      where: { action: "PROFILE_CORRECTION_REQ", isResolved: false },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Keamanan & Tata Kelola Sistem
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Pengaturan Pengguna, Reset Sandi & Audit Log
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola akses akun seluruh peran, reset kata sandi warga belajar/tutor,
          dan tinjau rekam jejak audit perubahan data kritis.
        </p>
      </div>

      <AdminPengaturanManager
        users={users}
        correctionRequests={correctionRequests.map((c) => ({
          id: c.id,
          actorName: c.actorName,
          actorRole: c.actorRole,
          action: c.action,
          targetType: c.targetType,
          summary: c.summary,
          isResolved: c.isResolved,
          createdAtLabel: formatDateId(c.createdAt),
        }))}
        logs={logs.map((l) => ({
          id: l.id,
          actorName: l.actorName,
          actorRole: l.actorRole,
          action: l.action,
          targetType: l.targetType,
          summary: l.summary,
          isResolved: l.isResolved,
          createdAtLabel: formatDateId(l.createdAt),
        }))}
        currentAdminId={session.userId}
      />
    </div>
  );
}
