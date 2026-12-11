import { prisma } from "@/lib/prisma";
import { AdminCmsManager } from "@/components/AdminCmsManager";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  const [institution, news, faqs] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.newsPost.findMany({ orderBy: { publishedAt: "desc" } }),
    prisma.faqItem.findMany({ orderBy: { orderIndex: "asc" } }),
  ]);

  const fallback = {
    name: "PKBM Tunas Mandiri",
    tagline:
      "Pendidikan Kesetaraan Resmi Paket B (SMP) & Paket C (SMA) — Fleksibel untuk Usia Sekolah dan Pekerja",
    npsn: "P9984210",
    accreditation: "A (Unggul)",
    accreditationNumber: "SK BAN-PDM No. 142/BAN-PDM/SK/2024",
    operationalPermit: "421.9/088/Disdik-PNF/2021",
    dapodikStatus: "Aktif & Tersinkronisasi Dapodik Kemendikdasmen",
    principalName: "Drs. Hendra Wijaya, M.Pd.",
    address: "Jl. Pendidikan Raya No. 45, Kota Bandung",
    phone: "(022) 720-4812",
    whatsapp: "6281234567890",
    email: "halo@pkbmtunasmandiri.sch.id",
    serviceHours: "Senin–Sabtu, 08.00–17.00 WIB",
    bankAccountInfo:
      "Bank BJB / BRI • 0124-8899-2026 a.n. Yayasan PKBM Tunas Mandiri",
    vision: "Menjadi pusat pendidikan kesetaraan yang kredibel dan inklusif.",
    mission: "Menyelenggarakan Paket B dan Paket C berbasis Kurikulum Merdeka.",
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          CMS Website Publik
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Kelola Konten Website Lembaga
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Perbarui identitas legalitas (NPSN & Akreditasi BAN-PDM), terbitkan berita/pengumuman,
          serta kelola daftar FAQ publik.
        </p>
      </div>

      <AdminCmsManager
        institution={institution ?? fallback}
        news={news.map((p) => ({
          ...p,
          publishedAt: p.publishedAt.toISOString(),
        }))}
        faqs={faqs}
      />
    </div>
  );
}
