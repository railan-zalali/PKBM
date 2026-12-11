import Link from "next/link";
import {
  Database,
  Download,
  CheckCircle2,
  AlertTriangle,
  Users,
  Layers,
  Award,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function checkStudentIssues(s: {
  nik: string;
  nisn: string;
  motherName: string;
  birthPlace: string;
  birthDate: string;
  hasRombel: boolean;
}): string[] {
  const issues: string[] = [];
  if (!/^\d{16}$/.test(s.nik)) issues.push("NIK belum 16 digit");
  if (!/^\d{10}$/.test(s.nisn)) issues.push("NISN belum 10 digit");
  if (s.motherName.trim().length < 2) issues.push("Nama Ibu Kandung kosong");
  if (s.birthPlace.trim().length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(s.birthDate))
    issues.push("TTL belum baku");
  if (!s.hasRombel) issues.push("Belum masuk Rombel");
  return issues;
}

export default async function AdminDapodikPage() {
  const [students, classroomCount, gradeCount] = await Promise.all([
    prisma.studentProfile.findMany({
      include: {
        user: { select: { name: true, email: true } },
        enrollments: {
          where: { status: "AKTIF" },
          include: { classroom: { select: { name: true } } },
        },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.classroom.count(),
    prisma.subjectGrade.count(),
  ]);

  const audited = students.map((s) => {
    const roomName = s.enrollments[0]?.classroom.name ?? null;
    const issues = checkStudentIssues({
      nik: s.nik,
      nisn: s.nisn,
      motherName: s.motherName,
      birthPlace: s.birthPlace,
      birthDate: s.birthDate,
      hasRombel: Boolean(roomName),
    });
    return {
      id: s.id,
      name: s.user.name,
      nisn: s.nisn,
      nik: s.nik,
      motherName: s.motherName,
      birthInfo: `${s.birthPlace}, ${s.birthDate}`,
      roomName,
      fundingType: s.fundingType,
      issues,
    };
  });

  const readyCount = audited.filter((a) => a.issues.length === 0).length;

  const exportPacks = [
    {
      type: "f-pd",
      icon: Users,
      title: "1. Ekspor Data Peserta Didik (F-PD Kesetaraan)",
      desc: `Memuat ${students.length} biodata warga belajar lengkap (NIK 16 digit & NISN 10 digit terjaga sebagai teks utuh di Excel).`,
    },
    {
      type: "rombel",
      icon: Layers,
      title: "2. Ekspor Data Rombongan Belajar & Anggota",
      desc: `Memuat pemetaan ${classroomCount} Rombel aktif, Wali Rombel (NUPTK), beserta daftar anggota per fase/tingkat.`,
    },
    {
      type: "nilai",
      icon: Award,
      title: "3. Ekspor Rekap Nilai, SKK & Capaian Semester",
      desc: `Memuat ${gradeCount} baris nilai akhir mata pelajaran Umum & P5 beserta target SKK dan predikat kelulusan.`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Integrasi Operasional Operator PKBM
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Ekspor Data Bantu Dapodik (.xlsx & .csv)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Validasi kelengkapan field wajib Dapodik PAUD-Dikdasmen/Kesetaraan
          sebelum mengunduh lembar kerja siap salin.
        </p>
      </div>

      {/* Kartu Paket Ekspor */}
      <section className="grid gap-4 md:grid-cols-3">
        {exportPacks.map((pack) => (
          <div
            key={pack.type}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-900">
                <pack.icon className="h-5 w-5" />
              </span>
              <h2 className="mt-3 font-display text-sm font-bold text-slate-900">
                {pack.title}
              </h2>
              <p className="mt-1 text-xs text-slate-600">{pack.desc}</p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
              <a
                href={`/api/admin/dapodik/export?type=${pack.type}&format=xlsx`}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-3 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Download className="h-3.5 w-3.5" /> Excel (.xlsx)
              </a>
              <a
                href={`/api/admin/dapodik/export?type=${pack.type}&format=csv`}
                className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                CSV
              </a>
            </div>
          </div>
        ))}
      </section>

      {/* Checklist Validasi Pra-Ekspor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-emerald-700" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Checklist Validasi Pra-Ekspor Dapodik ({readyCount}/
                {audited.length} Siap)
              </h2>
              <p className="text-xs text-slate-500">
                Memeriksa NIK (16 digit), NISN (10 digit), Nama Ibu Kandung,
                TTL, dan penempatan Rombel.
              </p>
            </div>
          </div>

          <Link
            href="/admin/akademik"
            className="text-xs font-semibold text-navy-900 hover:underline"
          >
            Lengkapi di Direktori Akademik →
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Warga Belajar</th>
                <th className="py-2 pr-4">NISN</th>
                <th className="py-2 pr-4">NIK</th>
                <th className="py-2 pr-4">Ibu Kandung</th>
                <th className="py-2 pr-4">Rombel</th>
                <th className="py-2">Status Validasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audited.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">
                    {a.name}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">{a.nisn}</td>
                  <td className="py-2.5 pr-4 font-mono">{a.nik}</td>
                  <td className="py-2.5 pr-4">{a.motherName}</td>
                  <td className="py-2.5 pr-4">{a.roomName ?? "-"}</td>
                  <td className="py-2.5">
                    {a.issues.length === 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Lengkap
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                        <AlertTriangle className="h-3.5 w-3.5" />{" "}
                        {a.issues.join(", ")}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
