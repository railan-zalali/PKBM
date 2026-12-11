import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileAccountClient } from "@/components/ProfileAccountClient";

export const dynamic = "force-dynamic";

export default async function SiswaProfilPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: { user: true },
  });
  if (!student) redirect("/masuk");

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Akun Warga Belajar & PWA
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Profil Dapodik, Keamanan Sandi & Aplikasi HP
        </h1>
      </div>

      <ProfileAccountClient
        role="WARGA_BELAJAR"
        name={student.user.name}
        email={student.user.email}
        initialPhone={student.user.phone ?? ""}
        studentInfo={{
          nisn: student.nisn,
          nik: student.nik,
          birthPlace: student.birthPlace,
          birthDate: student.birthDate,
          motherName: student.motherName,
          address: student.address,
          fundingType: student.fundingType,
        }}
      />
    </div>
  );
}
