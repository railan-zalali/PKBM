import { ShieldCheck, Award, Building2, UserCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ProfilPage() {
  const [institution, tutors] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.tutorProfile.findMany({ include: { user: true } }),
  ]);

  const missions = (institution?.mission ?? "").split("\n").filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Profil & Transparansi Lembaga
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
          {institution?.name ?? "PKBM Tunas Mandiri"}
        </h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          Satuan pendidikan nonformal resmi yang berkomitmen memperluas akses
          pendidikan kesetaraan bermutu dan diakui secara nasional.
        </p>
      </div>

      {/* Pusat Legalitas */}
      <section className="rounded-2xl border border-teal-200 bg-teal-50/70 p-6">
        <div className="flex items-center gap-2 text-teal-800">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">
            Pusat Legalitas Resmi & Akreditasi
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-white p-4 shadow-xs">
            <p className="text-xs text-slate-500">NPSN Nasional</p>
            <p className="mt-1 font-mono text-lg font-bold text-navy-900">
              {institution?.npsn}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-xs">
            <p className="text-xs text-slate-500">Akreditasi BAN-PDM</p>
            <p className="mt-1 font-display text-lg font-bold text-teal-700">
              {institution?.accreditation}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {institution?.accreditationNumber}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-xs">
            <p className="text-xs text-slate-500">Izin Operasional</p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {institution?.operationalPermit}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-xs">
            <p className="text-xs text-slate-500">Status Pendataan</p>
            <p className="mt-1 text-sm font-bold text-emerald-700">
              {institution?.dapodikStatus}
            </p>
          </div>
        </div>
      </section>

      {/* Visi & Misi */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-navy-900">
            <Award className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold">Visi Lembaga</h2>
          </div>
          <p className="mt-3 text-sm text-slate-700">{institution?.vision}</p>
          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
            <p className="font-semibold text-slate-900">Kepala PKBM</p>
            <p className="mt-0.5">{institution?.principalName}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-navy-900">
            <Building2 className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold">Misi Lembaga</h2>
          </div>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
            {missions.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Profil Tutor */}
      <section>
        <div className="flex items-center gap-2 text-navy-900">
          <UserCheck className="h-5 w-5" />
          <h2 className="font-display text-xl font-bold text-slate-900">
            Tutor & Pendamping Belajar (Contoh)
          </h2>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {tutors.map((tutor) => (
            <div
              key={tutor.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <p className="font-display text-base font-bold text-slate-900">
                {tutor.user.name}
              </p>
              <p className="text-xs font-semibold text-teal-700">
                {tutor.specialization}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {tutor.education} • NUPTK: {tutor.nuptk ?? "-"}
              </p>
              <p className="mt-2 text-sm text-slate-600">{tutor.bio}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
