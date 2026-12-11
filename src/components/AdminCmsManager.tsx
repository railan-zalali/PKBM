"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2,
  Newspaper,
  HelpCircle,
  Save,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  Pencil,
  X,
} from "lucide-react";

interface InstitutionData {
  name: string;
  tagline: string;
  npsn: string;
  accreditation: string;
  accreditationNumber: string;
  operationalPermit: string;
  dapodikStatus: string;
  principalName: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  serviceHours: string;
  bankAccountInfo: string;
  vision: string;
  mission: string;
}

interface NewsItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  isPublished: boolean;
  publishedAt: string;
}

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  orderIndex: number;
}

export function AdminCmsManager({
  institution,
  news,
  faqs,
}: {
  institution: InstitutionData;
  news: NewsItem[];
  faqs: FaqRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"profil" | "berita" | "faq">("profil");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Profil form state
  const [instForm, setInstForm] = useState<InstitutionData>(institution);
  const [savingInst, setSavingInst] = useState(false);

  // News form state
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsForm, setNewsForm] = useState({
    title: "",
    category: "PENGUMUMAN",
    excerpt: "",
    content: "",
    isPublished: true,
  });
  const [savingNews, setSavingNews] = useState(false);

  // FAQ form state
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqForm, setFaqForm] = useState({
    question: "",
    answer: "",
    orderIndex: faqs.length + 1,
  });
  const [savingFaq, setSavingFaq] = useState(false);

  function showNotice(type: "ok" | "err", text: string) {
    setNotice({ type, text });
  }

  async function saveInstitution(e: React.FormEvent) {
    e.preventDefault();
    setSavingInst(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/cms/institution", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(instForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("err", data.error ?? "Gagal menyimpan profil lembaga.");
        return;
      }
      showNotice(
        "ok",
        "Profil & legalitas lembaga berhasil diperbarui. Perubahan langsung tampil di website publik.",
      );
      router.refresh();
    } finally {
      setSavingInst(false);
    }
  }

  async function submitNews(e: React.FormEvent) {
    e.preventDefault();
    setSavingNews(true);
    setNotice(null);
    try {
      const url = editingNewsId
        ? `/api/admin/cms/news/${editingNewsId}`
        : "/api/admin/cms/news";
      const res = await fetch(url, {
        method: editingNewsId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newsForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("err", data.error ?? "Gagal menyimpan berita.");
        return;
      }
      setEditingNewsId(null);
      setNewsForm({
        title: "",
        category: "PENGUMUMAN",
        excerpt: "",
        content: "",
        isPublished: true,
      });
      showNotice(
        "ok",
        editingNewsId ? "Berita berhasil diperbarui." : "Berita baru berhasil diterbitkan.",
      );
      router.refresh();
    } finally {
      setSavingNews(false);
    }
  }

  async function togglePublishNews(item: NewsItem) {
    const res = await fetch(`/api/admin/cms/news/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !item.isPublished }),
    });
    if (res.ok) {
      showNotice(
        "ok",
        item.isPublished ? "Berita disimpan sebagai Draft." : "Berita diterbitkan ke publik.",
      );
      router.refresh();
    }
  }

  async function deleteNews(id: string) {
    if (!window.confirm("Hapus berita ini secara permanen?")) return;
    const res = await fetch(`/api/admin/cms/news/${id}`, { method: "DELETE" });
    if (res.ok) {
      showNotice("ok", "Berita berhasil dihapus.");
      router.refresh();
    }
  }

  async function submitFaq(e: React.FormEvent) {
    e.preventDefault();
    setSavingFaq(true);
    setNotice(null);
    try {
      const url = editingFaqId
        ? `/api/admin/cms/faqs/${editingFaqId}`
        : "/api/admin/cms/faqs";
      const res = await fetch(url, {
        method: editingFaqId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(faqForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("err", data.error ?? "Gagal menyimpan FAQ.");
        return;
      }
      setEditingFaqId(null);
      setFaqForm({ question: "", answer: "", orderIndex: faqs.length + 2 });
      showNotice("ok", editingFaqId ? "FAQ diperbarui." : "FAQ baru ditambahkan.");
      router.refresh();
    } finally {
      setSavingFaq(false);
    }
  }

  async function deleteFaq(id: string) {
    if (!window.confirm("Hapus item FAQ ini?")) return;
    const res = await fetch(`/api/admin/cms/faqs/${id}`, { method: "DELETE" });
    if (res.ok) {
      showNotice("ok", "FAQ dihapus.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {[
          { id: "profil" as const, label: "Profil & Legalitas", icon: Building2 },
          { id: "berita" as const, label: `Berita & Pengumuman (${news.length})`, icon: Newspaper },
          { id: "faq" as const, label: `FAQ Publik (${faqs.length})`, icon: HelpCircle },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setNotice(null);
            }}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-navy-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* TAB 1: PROFIL LEMBAGA */}
      {tab === "profil" && (
        <form
          onSubmit={saveInstitution}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Identitas, Legalitas BAN-PDM & Kontak Sekretariat
            </h2>
            <p className="text-xs text-slate-500">
              Data ini otomatis ditampilkan di Header, Beranda, halaman Profil & Legalitas,
              serta Footer website publik.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Lembaga PKBM *
              </label>
              <input
                required
                value={instForm.name}
                onChange={(e) => setInstForm({ ...instForm, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kepala PKBM *
              </label>
              <input
                required
                value={instForm.principalName}
                onChange={(e) =>
                  setInstForm({ ...instForm, principalName: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                NPSN Resmi *
              </label>
              <input
                required
                value={instForm.npsn}
                onChange={(e) => setInstForm({ ...instForm, npsn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Peringkat Akreditasi BAN-PDM *
              </label>
              <input
                required
                value={instForm.accreditation}
                onChange={(e) =>
                  setInstForm({ ...instForm, accreditation: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nomor SK Akreditasi *
              </label>
              <input
                required
                value={instForm.accreditationNumber}
                onChange={(e) =>
                  setInstForm({ ...instForm, accreditationNumber: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                SK Izin Operasional *
              </label>
              <input
                required
                value={instForm.operationalPermit}
                onChange={(e) =>
                  setInstForm({ ...instForm, operationalPermit: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Status Dapodik *
              </label>
              <input
                required
                value={instForm.dapodikStatus}
                onChange={(e) =>
                  setInstForm({ ...instForm, dapodikStatus: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tagline Hero Beranda *
              </label>
              <input
                required
                value={instForm.tagline}
                onChange={(e) => setInstForm({ ...instForm, tagline: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                WhatsApp Admin (Format 628xxx) *
              </label>
              <input
                required
                value={instForm.whatsapp}
                onChange={(e) =>
                  setInstForm({
                    ...instForm,
                    whatsapp: e.target.value.replace(/\D/g, ""),
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Telepon Sekretariat *
              </label>
              <input
                required
                value={instForm.phone}
                onChange={(e) => setInstForm({ ...instForm, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email Resmi *
              </label>
              <input
                required
                type="email"
                value={instForm.email}
                onChange={(e) => setInstForm({ ...instForm, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Jam Layanan *
              </label>
              <input
                required
                value={instForm.serviceHours}
                onChange={(e) =>
                  setInstForm({ ...instForm, serviceHours: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Rekening Resmi Pembayaran SPP (Tampil di Portal Keuangan Warga Belajar) *
              </label>
              <input
                required
                value={instForm.bankAccountInfo}
                onChange={(e) =>
                  setInstForm({ ...instForm, bankAccountInfo: e.target.value })
                }
                placeholder="Contoh: Bank BJB / BRI • 0124-8899-2026 a.n. Yayasan PKBM Tunas Mandiri"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Alamat Lengkap Sekretariat *
              </label>
              <textarea
                required
                rows={2}
                value={instForm.address}
                onChange={(e) => setInstForm({ ...instForm, address: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Visi Lembaga *
              </label>
              <textarea
                required
                rows={2}
                value={instForm.vision}
                onChange={(e) => setInstForm({ ...instForm, vision: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Misi Lembaga (pisahkan tiap poin dengan baris baru) *
              </label>
              <textarea
                required
                rows={4}
                value={instForm.mission}
                onChange={(e) => setInstForm({ ...instForm, mission: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingInst}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingInst ? "Menyimpan..." : "Simpan Perubahan Profil"}
          </button>
        </form>
      )}

      {/* TAB 2: BERITA & PENGUMUMAN */}
      {tab === "berita" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={submitNews}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingNewsId ? "Edit Berita / Pengumuman" : "Buat Berita Baru"}
              </h2>
              {editingNewsId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNewsId(null);
                    setNewsForm({
                      title: "",
                      category: "PENGUMUMAN",
                      excerpt: "",
                      content: "",
                      isPublished: true,
                    });
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  <X className="h-3.5 w-3.5" /> Batal
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Judul *
              </label>
              <input
                required
                value={newsForm.title}
                onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                placeholder="Contoh: Jadwal Pembagian E-Rapor Semester Ganjil"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kategori *
              </label>
              <select
                value={newsForm.category}
                onChange={(e) =>
                  setNewsForm({ ...newsForm, category: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="PENGUMUMAN">Pengumuman</option>
                <option value="BERITA">Berita</option>
                <option value="KEGIATAN_P5">Kegiatan P5 & Keterampilan</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ringkasan Singkat *
              </label>
              <textarea
                required
                rows={2}
                value={newsForm.excerpt}
                onChange={(e) =>
                  setNewsForm({ ...newsForm, excerpt: e.target.value })
                }
                placeholder="Ringkasan yang tampil di kartu Beranda..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Isi Lengkap *
              </label>
              <textarea
                required
                rows={5}
                value={newsForm.content}
                onChange={(e) =>
                  setNewsForm({ ...newsForm, content: e.target.value })
                }
                placeholder="Tulis informasi lengkap untuk warga belajar & masyarakat..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={newsForm.isPublished}
                onChange={(e) =>
                  setNewsForm({ ...newsForm, isPublished: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-navy-900"
              />
              Langsung terbitkan ke halaman publik
            </label>

            <button
              type="submit"
              disabled={savingNews}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {savingNews
                ? "Menyimpan..."
                : editingNewsId
                  ? "Simpan Perubahan"
                  : "Terbitkan Berita"}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {news.map((post) => (
              <div
                key={post.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-full bg-navy-50 px-2.5 py-0.5 font-bold text-navy-900">
                        {post.category.replace("_", " ")}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          post.isPublished
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {post.isPublished ? "Terbit" : "Draft"}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-bold text-slate-900">
                      {post.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{post.excerpt}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNewsId(post.id);
                      setNewsForm({
                        title: post.title,
                        category: post.category,
                        excerpt: post.excerpt,
                        content: post.content,
                        isPublished: post.isPublished,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePublishNews(post)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {post.isPublished ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Jadikan Draft
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Terbitkan
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNews(post.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: FAQ */}
      {tab === "faq" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={submitFaq}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingFaqId ? "Edit FAQ" : "Tambah FAQ Baru"}
              </h2>
              {editingFaqId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingFaqId(null);
                    setFaqForm({
                      question: "",
                      answer: "",
                      orderIndex: faqs.length + 1,
                    });
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"
                >
                  <X className="h-3.5 w-3.5" /> Batal
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nomor Urut
              </label>
              <input
                type="number"
                min={1}
                value={faqForm.orderIndex}
                onChange={(e) =>
                  setFaqForm({ ...faqForm, orderIndex: Number(e.target.value) || 1 })
                }
                className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Pertanyaan *
              </label>
              <input
                required
                value={faqForm.question}
                onChange={(e) =>
                  setFaqForm({ ...faqForm, question: e.target.value })
                }
                placeholder="Contoh: Berapa lama masa tempuh Paket C?"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Jawaban *
              </label>
              <textarea
                required
                rows={4}
                value={faqForm.answer}
                onChange={(e) =>
                  setFaqForm({ ...faqForm, answer: e.target.value })
                }
                placeholder="Jawaban singkat, sopan, dan mudah dipahami..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingFaq}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {savingFaq
                ? "Menyimpan..."
                : editingFaqId
                  ? "Simpan Perubahan FAQ"
                  : "Tambah FAQ"}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {faqs.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-teal-700">
                      Urutan #{item.orderIndex}
                    </span>
                    <h3 className="mt-0.5 font-display text-sm font-bold text-slate-900">
                      {item.question}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{item.answer}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2 border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFaqId(item.id);
                      setFaqForm({
                        question: item.question,
                        answer: item.answer,
                        orderIndex: item.orderIndex,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteFaq(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
