import Link from "next/link";
import {
  ShieldCheck,
  BookOpen,
  Clock,
  Award,
  CheckCircle2,
  ArrowRight,
  Users,
  FileCheck2,
  MessageCircle,
  QrCode,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateId, formatRupiah } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [institution, programs, news, studentCount, tutorCount] =
    await Promise.all([
      prisma.institutionSetting.findUnique({ where: { id: "default" } }),
      prisma.program.findMany({
        where: { isActive: true },
        include: { _count: { select: { subjects: true } } },
        orderBy: { code: "asc" },
      }),
      prisma.newsPost.findMany({
        where: { isPublished: true },
        orderBy: { publishedAt: "desc" },
        take: 3,
      }),
      prisma.studentProfile.count({ where: { status: "AKTIF" } }),
      prisma.tutorProfile.count(),
    ]);

  const waUrl = `https://wa.me/${institution?.whatsapp ?? "6281234567890"}?text=${encodeURIComponent(
    "Halo Admin PKBM Tunas Mandiri, saya ingin berkonsultasi mengenai pendaftaran Paket B / Paket C.",
  )}`;

  return (
    <div>
      {/* Hero Section: Trust-First */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-teal-700 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:py-20 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-teal-200 ring-1 ring-white/20">
              <ShieldCheck className="h-4 w-4 text-teal-300" />
              <span>
                Resmi Kemendikdasmen • NPSN {institution?.npsn ?? "P9984210"} •
                Akreditasi {institution?.accreditation ?? "A"}
              </span>
            </div>

            <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
              Raih Ijazah Resmi SMP & SMA Secara Fleksibel, Terakreditasi, dan
              Diakui Negara
            </h1>

            <p className="mt-4 max-w-2xl text-base text-blue-100 sm:text-lg">
              {institution?.tagline ??
                "Pendidikan Kesetaraan Paket B (SMP) & Paket C (SMA) berbasis Kurikulum Merdeka dengan model Blended Learning — dirancang untuk siswa usia sekolah maupun pekerja."}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/ppdb"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-amber-700"
              >
                <span>Daftar PPDB Online</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-navy-900 shadow-sm transition hover:bg-blue-50"
              >
                <MessageCircle className="h-4 w-4 text-teal-700" />
                <span>Konsultasi WhatsApp</span>
              </a>
              <Link
                href="/masuk"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Masuk Portal LMS
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                Jaminan Legalitas & Keunggulan
              </p>
              <ul className="mt-4 space-y-3.5 text-sm">
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-300" />
                  <span>
                    <strong>Terdaftar Dapodik & Ber-NISN:</strong> Ijazah sah
                    untuk kuliah PTN/PTS, melamar kerja, dan instansi.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-300" />
                  <span>
                    <strong>Jalur Gratis BOP (&lt; 21 Tahun):</strong> Tersedia
                    subsidi pendidikan bagi usia sekolah dan jalur mandiri terjangkau
                    untuk pekerja.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-300" />
                  <span>
                    <strong>LMS Ringan & Mobile-First:</strong> Akses modul,
                    tugas, absensi SKK, dan ujian CBT langsung dari HP.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-300" />
                  <span>
                    <strong>Verifikasi Dokumen QR:</strong> Keaslian Surat Aktif,
                    E-Rapor, dan SKL bisa dicek publik secara instan.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Ringkasan Statistik Lembaga */}
      <section className="mx-auto -mt-6 max-w-6xl px-4">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4">
          <div className="p-2">
            <p className="text-xs font-medium text-slate-500">Akreditasi BAN-PDM</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-navy-900">
              {institution?.accreditation ?? "A"}
            </p>
          </div>
          <div className="p-2">
            <p className="text-xs font-medium text-slate-500">NPSN Resmi</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-teal-700">
              {institution?.npsn ?? "P9984210"}
            </p>
          </div>
          <div className="p-2">
            <p className="text-xs font-medium text-slate-500">Warga Belajar Aktif</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {studentCount}
            </p>
          </div>
          <div className="p-2">
            <p className="text-xs font-medium text-slate-500">Tutor Tersertifikasi</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {tutorCount}
            </p>
          </div>
        </div>
      </section>

      {/* Program Pendidikan */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Kurikulum Merdeka Kesetaraan
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Program Pendidikan Kesetaraan
            </h2>
          </div>
          <Link
            href="/program"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:underline"
          >
            Lihat Kurikulum, SKK & Biaya <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid gap-6 md:grid-cols-2">
          {programs.map((prog) => (
            <div
              key={prog.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-navy-900/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-bold text-navy-900">
                    {prog.equivalentLevel}
                  </span>
                  <span className="text-xs font-semibold text-teal-700">
                    1 JP = {prog.jpMinutes} menit
                  </span>
                </div>
                <h3 className="mt-3 font-display text-xl font-bold text-slate-900">
                  {prog.name}
                </h3>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {prog.phases} • {prog._count.subjects} Mapel Contoh Terdaftar
                </p>
                <p className="mt-3 text-sm text-slate-600">{prog.description}</p>
                <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <Clock className="h-3.5 w-3.5 text-teal-700" />
                    Pola Belajar Blended
                  </p>
                  <p className="mt-1">{prog.scheduleSummary}</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div>
                  <p className="text-[11px] text-slate-500">
                    Usia &lt; 21 th: <strong className="text-teal-700">Gratis BOP</strong>
                  </p>
                  <p className="text-xs font-semibold text-slate-800">
                    Mandiri: {formatRupiah(prog.monthlyFee)}/bln
                  </p>
                </div>
                <Link
                  href="/ppdb"
                  className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  Daftar {prog.name}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Alur Pendaftaran 4 Langkah */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Mudah & Transparan
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              4 Langkah Menjadi Warga Belajar Resmi
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                icon: FileCheck2,
                title: "Isi Formulir PPDB",
                desc: "Daftar online dari HP, pilih Paket B/C, jalur BOP Gratis atau Mandiri.",
              },
              {
                step: "02",
                icon: ShieldCheck,
                title: "Verifikasi Berkas",
                desc: "Operator memeriksa Ijazah, KK, Akta & KTP. Pantau di halaman Lacak PPDB.",
              },
              {
                step: "03",
                icon: Users,
                title: "Masuk Dapodik & Rombel",
                desc: "Diterima resmi, data masuk Dapodik & akun LMS langsung aktif.",
              },
              {
                step: "04",
                icon: Award,
                title: "Belajar Blended & Lulus",
                desc: "Selesaikan modul/SKK, ikuti ujian CBT/UPK, dan raih ijazah kesetaraan resmi.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white">
                    <item.icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-400">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Berita & Pengumuman */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Informasi Terkini
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              Berita, Pengumuman & Kegiatan P5
            </h2>
          </div>
          <Link
            href="/berita"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:underline"
          >
            Semua Berita <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {news.map((post) => (
            <article
              key={post.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-700">
                    {post.category.replace("_", " ")}
                  </span>
                  <span className="text-slate-500">
                    {formatDateId(post.publishedAt)}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-900">
                  {post.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600">{post.excerpt}</p>
              </div>
              <Link
                href={`/berita#${post.slug}`}
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
              >
                Baca selengkapnya <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          ))}
        </div>

        {/* Banner Verifikasi QR */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-navy-900/15 bg-navy-50 p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Cek Keaslian Dokumen & Surat Keterangan PKBM
              </h3>
              <p className="text-sm text-slate-600">
                Instansi, kampus, atau perusahaan dapat memverifikasi keabsahan
                Surat Keterangan Aktif, E-Rapor, dan SKL lewat kode QR resmi.
              </p>
            </div>
          </div>
          <Link
            href="/verifikasi"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <BookOpen className="h-4 w-4" />
            Buka Verifikasi QR
          </Link>
        </div>
      </section>
    </div>
  );
}
