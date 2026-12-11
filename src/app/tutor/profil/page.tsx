import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileAccountClient } from "@/components/ProfileAccountClient";

export const dynamic = "force-dynamic";

export default async function TutorProfilPage() {
  const session = await getSession();
  if (!session || session.role !== "TUTOR") redirect("/masuk");

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: session.userId },
    include: { user: true },
  });
  if (!tutor) redirect("/masuk");

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Akun Pendidik / Fasilitator
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Profil Tutor, Keamanan Sandi & Pengaturan PWA
        </h1>
      </div>

      <ProfileAccountClient
        role="TUTOR"
        name={tutor.user.name}
        email={tutor.user.email}
        initialPhone={tutor.user.phone ?? ""}
        tutorInfo={{
          nuptk: tutor.nuptk ?? "-",
          education: tutor.education,
          specialization: tutor.specialization,
          bio: tutor.bio,
        }}
      />
    </div>
  );
}
