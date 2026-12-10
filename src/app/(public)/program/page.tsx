import Link from "next/link";
import { BookOpen, Layers, Clock, Wallet, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatRupiah } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function ProgramPage() {
  const programs = await prisma.program.findMany({
    where: { isActive: true },
    include: { subjects: { orderBy: [{ category: "desc" }, { code: "asc" }] } },
    orderBy: { code: "asc" },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Kurikulum Merdeka Pendidikan Kesetaraan
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
          Program Paket B (SMP) & Paket C (SMA)
        </h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          Struktur kurikulum menggabungkan Kelompok Mata Pelajaran Umum dengan
          Kelompok Pemberdayaan & Keterampilan (P5) yang terukur melalui sistem
          Satuan Kredit Kompetensi (SKK).
        </p>
      </div>

      {/* Penjelasan Rumus SKK */}
      <section className="rounded-2xl border border-navy-900/15 bg-navy-50 p-6">
        <div className="flex items-center gap-2 text-navy-900">
          <Layers className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">
            Sistem Beban Belajar SKK (Blended Learning)
          </h2>
        </div>
        <p className="mt-2 text-sm text-slate-700">
          Warga belajar dapat memenuhi <strong>1 SKK</strong> secara fleksibel
          melalui kombinasi tiga moda pembelajaran:
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-4">
            <p className="text-xs font-bold text-navy-900">1 JP Tatap Muka</p>
            <p className="mt-1 text-xs text-slate-600">
              Pertemuan langsung di kelas atau praktik keterampilan P5 bersama tutor.
            </p>
          </div>
          <div className="rounded-xl bg-white p-4">
            <p className="text-xs font-bold text-teal-700">2 JP Tutorial</p>
            <p className="mt-1 text-xs text-slate-600">
              Bimbingan kelompok atau sesi daring interaktif (Zoom/Google Meet).
            </p>
          </div>
          <div className="rounded-xl bg-white p-4">
            <p className="text-xs font-bold text-amber-600">3 JP Mandiri Daring</p>
            <p className="mt-1 text-xs text-slate-600">
              Mempelajari modul digital, tugas, forum diskusi, dan kuis di LMS kapan saja.
            </p>
          </div>
        </div>
      </section>

      {/* Daftar Program & Mapel Contoh */}
      <div className="space-y-8">
        {programs.map((prog) => (
          <section
            key={prog.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-bold text-navy-900">
                  {prog.equivalentLevel} • {prog.phases}
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
                  {prog.name}
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">
                  {prog.description}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <p className="flex items-center gap-1.5 font-bold text-slate-900">
                  <Wallet className="h-4 w-4 text-teal-700" />
                  Rincian Biaya
                </p>
                <p className="mt-1.5 text-slate-700">
                  • Subsidi BOP (&lt; 21 th):{" "}
                  <strong className="text-teal-700">Gratis SPP</strong>
                </p>
                <p className="mt-1 text-slate-700">
                  • Jalur Mandiri: Daftar {formatRupiah(prog.registrationFee)} • SPP{" "}
                  {formatRupiah(prog.monthlyFee)}/bln
                </p>
                <p className="mt-1 flex items-center gap-1 text-slate-500">
                  <Clock className="h-3.5 w-3.5" /> Durasi 1 JP = {prog.jpMinutes} menit
                </p>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <BookOpen className="h-4 w-4 text-navy-900" />
                Contoh Struktur Mata Pelajaran & Pemberdayaan P5
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {prog.subjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          sub.category === "PEMBERDAYAAN_P5"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {sub.category === "PEMBERDAYAAN_P5"
                          ? "Pemberdayaan / P5"
                          : "Mapel Umum"}
                      </span>
                      <span className="font-mono text-xs font-semibold text-navy-900">
                        Fase {sub.phase} • {sub.targetSkk} SKK
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">
                      {sub.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {sub.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <Link
                href="/ppdb"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Daftar {prog.name} Sekarang <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
