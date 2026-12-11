import Link from "next/link";
import { FileText, Search, CalendarDays } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PpdbForm } from "@/components/PpdbForm";

export const dynamic = "force-dynamic";

export default async function PpdbPage() {
  const [institution, waves, activePrograms] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.ppdbWave.findMany({
      include: { _count: { select: { applications: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.program.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
    }),
  ]);

  const todayIso = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  const openWave =
    waves.find(
      (w) =>
        w.isOpen &&
        todayIso >= w.startDate &&
        todayIso <= w.endDate &&
        w._count.applications < w.quota,
    ) ?? waves.find((w) => w.isOpen && w._count.applications < w.quota);
  const waveOpen = waves.length === 0 || Boolean(openWave);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Penerimaan Peserta Didik Baru (PPDB) {openWave?.academicYear ?? "2026/2027"}
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
            Pendaftaran Online Paket B & Paket C
          </h1>
        </div>
        <Link
          href="/ppdb/lacak"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-navy-900 bg-white px-4 text-sm font-semibold text-navy-900 hover:bg-navy-50"
        >
          <Search className="h-4 w-4" />
          Sudah Daftar? Lacak Status PPDB
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <PpdbForm
            whatsappNumber={institution?.whatsapp ?? "6281234567890"}
            waveOpen={waveOpen}
            waveName={openWave?.name}
            programs={activePrograms.map((p) => ({
              code: p.code,
              title: p.name,
              sub: `${p.equivalentLevel} • ${p.phases}`,
              desc: p.description,
            }))}
          />
        </div>

        <aside className="space-y-4 lg:col-span-4">
          {openWave && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 text-xs text-teal-950">
              <p className="flex items-center gap-1.5 font-display text-sm font-bold text-teal-900">
                <CalendarDays className="h-4 w-4 text-teal-700" />
                {openWave.name}
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-teal-800">
                Periode: {openWave.startDate} s.d. {openWave.endDate} • Kuota{" "}
                {openWave.quota} peserta
              </p>
              {openWave.announcement && (
                <p className="mt-2 text-teal-900">{openWave.announcement}</p>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <FileText className="h-4 w-4 text-navy-900" />
              Syarat Dokumen Resmi
            </h2>
            <div className="mt-3 space-y-3 text-xs text-slate-600">
              <div>
                <p className="font-bold text-slate-900">Paket B (Setara SMP):</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>Scan/Foto Ijazah SD/MI/Paket A (atau SKL)</li>
                  <li>Kartu Keluarga (KK) & Akta Kelahiran</li>
                  <li>KTP Orang Tua/Wali atau KTP Peserta (≥ 17 th)</li>
                  <li>Pas Foto terbaru (latar biru)</li>
                  <li>Rapor & Surat Mutasi (khusus pindahan)</li>
                </ul>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="font-bold text-slate-900">Paket C (Setara SMA):</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>Scan/Foto Ijazah SMP/MTs/Paket B (atau SKL)</li>
                  <li>Kartu Keluarga (KK) & Akta Kelahiran</li>
                  <li>KTP Peserta (≥ 17 th) atau KTP Orang Tua</li>
                  <li>Pas Foto terbaru (latar merah)</li>
                  <li>Rapor lengkap & Surat Mutasi (khusus pindahan)</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
            <p className="font-bold">Catatan Regulasi Kesetaraan</p>
            <p className="mt-1">
              Pendidikan kesetaraan ditempuh secara berjenjang dan terdaftar di
              Dapodik. Pendaftar tidak dapat melompat jenjang tanpa bukti rapor
              atau ijazah sah sebelumnya.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
