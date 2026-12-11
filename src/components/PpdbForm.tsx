"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Send,
  MessageCircle,
  ArrowLeft,
  ArrowRight,
  Upload,
  FileText,
  Sparkles,
  Trash2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { compressDocumentFile, formatBytes } from "@/lib/image-compress";

interface DocUploadSlot {
  code: string;
  label: string;
  hint: string;
  requiredFor: "ALL" | "PINDAHAN";
}

const DOC_SLOTS: DocUploadSlot[] = [
  {
    code: "IJAZAH",
    label: "Ijazah Jenjang Sebelumnya / SKL",
    hint: "Ijazah SD/MI untuk Paket B; SMP/MTs untuk Paket C",
    requiredFor: "ALL",
  },
  {
    code: "KK",
    label: "Kartu Keluarga (KK)",
    hint: "Pastikan NIK & Nama Ibu Kandung terbaca jelas",
    requiredFor: "ALL",
  },
  {
    code: "AKTA",
    label: "Akta Kelahiran",
    hint: "Foto utuh tanpa terpotong",
    requiredFor: "ALL",
  },
  {
    code: "KTP",
    label: "KTP Peserta (≥17 th) / Orang Tua",
    hint: "Wajib untuk validasi identitas",
    requiredFor: "ALL",
  },
  {
    code: "FOTO",
    label: "Pas Foto Terbaru",
    hint: "Latar biru (Paket B) / latar merah (Paket C)",
    requiredFor: "ALL",
  },
  {
    code: "RAPOR_MUTASI",
    label: "Rapor & Surat Mutasi Sekolah Asal",
    hint: "Wajib khusus peserta pindahan dari SMP/SMA/MTs/MA",
    requiredFor: "PINDAHAN",
  },
];

const STEPS = [
  { num: 1, title: "Program & Jalur" },
  { num: 2, title: "Biodata Dapodik" },
  { num: 3, title: "Kontak & Wali" },
  { num: 4, title: "Unggah Berkas" },
];

interface SelectedUpload {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  wasCompressed: boolean;
}

export interface PpdbProgramChoice {
  code: string;
  title: string;
  sub: string;
  desc: string;
}

const DEFAULT_PROGRAM_CHOICES: PpdbProgramChoice[] = [
  {
    code: "PAKET_B",
    title: "Program Paket B",
    sub: "Setara SMP / MTs • Fase D (Kelas 7–9)",
    desc: "Untuk lulusan SD/MI/Paket A atau pindahan SMP.",
  },
  {
    code: "PAKET_C",
    title: "Program Paket C",
    sub: "Setara SMA / MA • Fase E & F (Kelas 10–12)",
    desc: "Untuk lulusan SMP/MTs/Paket B & kelas pekerja.",
  },
];

const PPDB_DRAFT_KEY = "pkbm_ppdb_form_draft_v1";

function computeAgeYears(birthDateIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso)) return null;
  const birth = new Date(`${birthDateIso}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const mDiff = now.getMonth() - birth.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function PpdbForm({
  whatsappNumber,
  waveOpen = true,
  waveName,
  programs,
}: {
  whatsappNumber: string;
  waveOpen?: boolean;
  waveName?: string;
  programs?: PpdbProgramChoice[];
}) {
  const programChoices =
    programs && programs.length > 0 ? programs : DEFAULT_PROGRAM_CHOICES;
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    programCode: programChoices.some((p) => p.code === "PAKET_C")
      ? "PAKET_C"
      : (programChoices[0]?.code ?? "PAKET_C"),
    entryType: "BARU",
    fundingRequest: "MANDIRI_BERBAYAR",
    fullName: "",
    nik: "",
    nisn: "",
    birthPlace: "",
    birthDate: "",
    motherName: "",
    previousSchool: "",
    phone: "",
    email: "",
    guardianName: "",
    guardianPhone: "",
    occupation: "",
    address: "",
  });

  // Restore text draft from sessionStorage so accidental mobile refreshes don't wipe Steps 1–3
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PPDB_DRAFT_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Partial<typeof form>;
      if (parsed && typeof parsed === "object") {
        setForm((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore restricted sessionStorage
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(PPDB_DRAFT_KEY, JSON.stringify(form));
    } catch {
      // Ignore quota limits
    }
  }, [form]);

  const [uploads, setUploads] = useState<Record<string, SelectedUpload>>({});
  const [compressingCode, setCompressingCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    regCode: string;
    fullName: string;
    birthDate: string;
    uploadedCount: number;
  } | null>(null);

  const visibleDocSlots = DOC_SLOTS.filter(
    (s) => s.requiredFor === "ALL" || form.entryType === "PINDAHAN",
  );

  function validateStep(currentStep: number): string | null {
    if (currentStep === 2) {
      if (form.fullName.trim().length < 3)
        return "Nama lengkap minimal 3 karakter (sesuai Akta/Ijazah).";
      if (!/^\d{16}$/.test(form.nik))
        return "NIK harus tepat 16 digit angka (sesuai Kartu Keluarga).";
      if (form.nisn && !/^\d{10}$/.test(form.nisn))
        return "NISN harus tepat 10 digit angka jika diisi.";
      if (form.motherName.trim().length < 2)
        return "Nama Ibu Kandung wajib diisi untuk pendataan Dapodik.";
      if (form.birthPlace.trim().length < 2 || !form.birthDate)
        return "Tempat dan tanggal lahir wajib diisi.";
      if (form.previousSchool.trim().length < 3)
        return "Asal sekolah / ijazah terakhir wajib diisi.";
    }
    if (currentStep === 3) {
      if (form.phone.trim().length < 9)
        return "Nomor WhatsApp aktif wajib diisi (minimal 9 digit).";
      if (form.address.trim().length < 8)
        return "Alamat domisili lengkap wajib diisi.";
    }
    if (currentStep === 4) {
      const missing = visibleDocSlots.filter((slot) => !uploads[slot.code]);
      if (missing.length > 0) {
        return `Mohon unggah berkas wajib: ${missing.map((m) => m.label).join(", ")}.`;
      }
    }
    return null;
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError("");
    setStep((s) => Math.min(4, s + 1));
  }

  async function handleFileSelect(docCode: string, file: File | undefined) {
    if (!file) return;
    setError("");
    setCompressingCode(docCode);
    try {
      const processed = await compressDocumentFile(file);
      setUploads((prev) => ({ ...prev, [docCode]: processed }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Berkas tidak valid atau terlalu besar.",
      );
    } finally {
      setCompressingCode(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateStep(4);
    if (err) {
      setError(err);
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const fd = new FormData();
      for (const [key, val] of Object.entries(form)) {
        fd.append(key, val);
      }
      for (const slot of visibleDocSlots) {
        const up = uploads[slot.code];
        if (up) fd.append(`doc_${slot.code}`, up.file);
      }

      const res = await fetch("/api/ppdb", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal mengirim pendaftaran.");
        return;
      }

      try {
        sessionStorage.removeItem(PPDB_DRAFT_KEY);
      } catch {}

      setResult({
        regCode: data.application.regCode,
        fullName: data.application.fullName,
        birthDate: data.application.birthDate,
        uploadedCount:
          data.application.uploadedCount ??
          data.application.documents?.length ??
          0,
      });
    } catch {
      setError("Gagal terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!waveOpen) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <h2 className="font-display text-lg font-bold">
          Pendaftaran PPDB Sementara Ditutup
        </h2>
        <p className="mt-1">
          Gelombang pendaftaran saat ini belum dibuka. Silakan hubungi Admin PKBM
          melalui WhatsApp untuk informasi jadwal gelombang berikutnya.
        </p>
      </div>
    );
  }

  if (result) {
    const waText = encodeURIComponent(
      `Halo Admin PKBM Tunas Mandiri, saya ${result.fullName} telah mendaftar PPDB Online dengan Nomor Pendaftaran ${result.regCode} beserta ${result.uploadedCount} berkas syarat. Mohon arahan verifikasi.`,
    );
    return (
      <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-teal-700" />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Pendaftaran PPDB & Berkas Berhasil Dikirim!
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              {result.uploadedCount} berkas syarat telah tersimpan aman di ruang
              penyimpanan terproteksi. Simpan nomor pendaftaran berikut untuk
              memantau verifikasi Operator PKBM.
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-teal-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Nomor Pendaftaran Anda
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-navy-900">
            {result.regCode}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Atas nama: <strong>{result.fullName}</strong> • Tgl Lahir:{" "}
            {result.birthDate}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={`/ppdb/lacak?regCode=${encodeURIComponent(result.regCode)}&birthDate=${encodeURIComponent(result.birthDate)}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
          >
            Lacak Status Sekarang
          </Link>
          <a
            href={`https://wa.me/${whatsappNumber}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <MessageCircle className="h-4 w-4" />
            Konfirmasi ke WhatsApp Admin
          </a>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
    >
      {/* Header & 4-Step Progress Bar */}
      <div>
        {waveName && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            {waveName}
          </span>
        )}
        <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
          Formulir Pendaftaran PPDB Online (4 Langkah)
        </h2>

        <ol className="mt-4 grid grid-cols-4 gap-2" aria-label="Tahapan pendaftaran">
          {STEPS.map((s) => {
            const done = step > s.num;
            const current = step === s.num;
            return (
              <li
                key={s.num}
                className={`rounded-xl border px-2.5 py-2 text-center transition ${
                  current
                    ? "border-navy-900 bg-navy-50 text-navy-900"
                    : done
                      ? "border-teal-200 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                <p className="font-mono text-xs font-bold">
                  {done ? "✓" : `0${s.num}`}
                </p>
                <p className="mt-0.5 hidden text-[11px] font-semibold sm:block">
                  {s.title}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* LANGKAH 1: PROGRAM & JALUR */}
      {step === 1 && (
        <fieldset className="space-y-5">
          <legend className="text-sm font-bold text-navy-900">
            Langkah 1: Pilih Program Kesetaraan & Jalur Pembiayaan
          </legend>

          <div className="grid gap-3 sm:grid-cols-2">
            {programChoices.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setForm({ ...form, programCode: opt.code })}
                className={`rounded-xl border p-4 text-left transition ${
                  form.programCode === opt.code
                    ? "border-navy-900 bg-navy-50 ring-2 ring-navy-900/20"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <p className="font-display text-sm font-bold text-slate-900">
                  {opt.title}
                </p>
                <p className="text-xs font-semibold text-teal-700">{opt.sub}</p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600">{opt.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Jenis Pendaftaran *
              </label>
              <select
                value={form.entryType}
                onChange={(e) => setForm({ ...form, entryType: e.target.value })}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="BARU">Peserta Baru (Lulusan SD/SMP)</option>
                <option value="PINDAHAN">Pindahan / Mutasi Sekolah Formal</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Jalur Pembiayaan *
              </label>
              <select
                value={form.fundingRequest}
                onChange={(e) =>
                  setForm({ ...form, fundingRequest: e.target.value })
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="BOP_GRATIS">
                  Ajukan Subsidi BOP Gratis (Usia &lt; 21 Tahun)
                </option>
                <option value="MANDIRI_BERBAYAR">
                  Mandiri / Kelas Pekerja Fleksibel
                </option>
              </select>
            </div>
          </div>
        </fieldset>
      )}

      {/* LANGKAH 2: BIODATA DAPODIK */}
      {step === 2 && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-navy-900">
            Langkah 2: Biodata Calon Warga Belajar (Sesuai KK & Akta untuk Dapodik)
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Lengkap (Sesuai Akta/Ijazah) *
              </label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Contoh: Ahmad Fauzan"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label className="font-semibold text-slate-700">
                  NIK (16 Digit Angka) *
                </label>
                <span
                  className={`font-mono ${
                    form.nik.length === 16
                      ? "font-bold text-emerald-700"
                      : "text-slate-400"
                  }`}
                >
                  {form.nik.length}/16
                </span>
              </div>
              <input
                required
                inputMode="numeric"
                maxLength={16}
                value={form.nik}
                onChange={(e) =>
                  setForm({ ...form, nik: e.target.value.replace(/\D/g, "") })
                }
                placeholder="3273xxxxxxxxxxxx"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                NISN (10 Digit, Opsional jika lupa)
              </label>
              <input
                inputMode="numeric"
                maxLength={10}
                value={form.nisn}
                onChange={(e) =>
                  setForm({ ...form, nisn: e.target.value.replace(/\D/g, "") })
                }
                placeholder="00xxxxxxxx"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Ibu Kandung (Wajib Dapodik) *
              </label>
              <input
                required
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                placeholder="Sesuai Kartu Keluarga"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tempat Lahir *
              </label>
              <input
                required
                value={form.birthPlace}
                onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
                placeholder="Contoh: Bandung"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tanggal Lahir *
              </label>
              <input
                required
                type="date"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          {form.fundingRequest === "BOP_GRATIS" &&
            (() => {
              const age = computeAgeYears(form.birthDate);
              if (age !== null && age >= 21) {
                return (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <p className="font-bold">
                        Perhatian Regulasi Usia Subsidi BOP ({age} Tahun)
                      </p>
                      <p className="mt-0.5">
                        Sesuai juknis Kemendikdasmen, Subsidi BOP Gratis diprioritaskan
                        bagi warga belajar usia &lt; 21 tahun. Operator PKBM akan
                        memverifikasi kelayakan atau mengalihkan ke Jalur Mandiri.
                      </p>
                    </div>
                  </div>
                );
              }
              return null;
            })()}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Asal Sekolah / Ijazah Terakhir *
            </label>
            <input
              required
              value={form.previousSchool}
              onChange={(e) =>
                setForm({ ...form, previousSchool: e.target.value })
              }
              placeholder="Contoh: SMPN 12 Bandung (Lulus 2022) atau Pindahan Kelas 11"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        </fieldset>
      )}

      {/* LANGKAH 3: KONTAK, WALI & PEKERJAAN */}
      {step === 3 && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-navy-900">
            Langkah 3: Kontak Aktif, Alamat & Data Wali / Pekerjaan
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nomor WhatsApp Aktif *
              </label>
              <input
                required
                inputMode="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email (Opsional — dipakai untuk akun LMS)
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="nama@email.com"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Orang Tua / Wali / Kontak Darurat
              </label>
              <input
                value={form.guardianName}
                onChange={(e) =>
                  setForm({ ...form, guardianName: e.target.value })
                }
                placeholder="Nama orang tua atau keluarga"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                No. HP Wali / Kontak Darurat
              </label>
              <input
                inputMode="tel"
                value={form.guardianPhone}
                onChange={(e) =>
                  setForm({ ...form, guardianPhone: e.target.value })
                }
                placeholder="08xxxxxxxxxx"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Aktivitas / Pekerjaan Saat Ini (Membantu penjadwalan kelas)
              </label>
              <input
                value={form.occupation}
                onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                placeholder="Contoh: Pelajar Homeschooling, Karyawan Shift, Wirausaha UMKM"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Alamat Domisili Lengkap *
            </label>
            <textarea
              required
              rows={3}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Nama jalan, RT/RW, kelurahan, kecamatan, kota/kabupaten"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>
        </fieldset>
      )}

      {/* LANGKAH 4: UNGGAH BERKAS DENGAN KOMPRESI BROWSER */}
      {step === 4 && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-navy-900">
            Langkah 4: Unggah Berkas Syarat (Foto Kamera HP / PDF)
          </legend>
          <div className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <p>
              <strong>Hemat Kuota & Aman UU PDP:</strong> Foto dari kamera HP
              dikompresi otomatis di perangkat Anda (maks 2 MB) dan disimpan di
              penyimpanan privat terenkripsi (bukan folder publik).
            </p>
          </div>

          <div className="space-y-3">
            {visibleDocSlots.map((slot) => {
              const up = uploads[slot.code];
              const isBusy = compressingCode === slot.code;
              return (
                <div
                  key={slot.code}
                  className={`rounded-xl border p-4 transition ${
                    up
                      ? "border-teal-300 bg-teal-50/40"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {slot.label} <span className="text-red-600">*</span>
                      </p>
                      <p className="text-xs text-slate-500">{slot.hint}</p>
                      {up && (
                        <p className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-teal-800">
                          <FileText className="h-3.5 w-3.5" />
                          <span>{up.file.name}</span>
                          <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
                            {up.wasCompressed
                              ? `${formatBytes(up.originalBytes)} → ${formatBytes(up.compressedBytes)}`
                              : formatBytes(up.compressedBytes)}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-navy-900 bg-white px-3.5 text-xs font-semibold text-navy-900 hover:bg-navy-50">
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {isBusy
                            ? "Mengompresi..."
                            : up
                              ? "Ganti Berkas"
                              : "Pilih / Foto"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="sr-only"
                          disabled={isBusy}
                          onChange={(e) =>
                            handleFileSelect(slot.code, e.target.files?.[0])
                          }
                        />
                      </label>
                      {up && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...uploads };
                            delete next[slot.code];
                            setUploads(next);
                          }}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                          aria-label={`Hapus ${slot.label}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Navigation Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => {
              setError("");
              setStep((s) => s - 1);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Sebelumnya
          </button>
        ) : (
          <span className="text-xs text-slate-500">Langkah {step} dari 4</span>
        )}

        {step < 4 ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800"
          >
            Lanjut ke Langkah {step + 1}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={submitting || compressingCode !== null}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-800 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>
              {submitting ? "Mengunggah & Mengirim..." : "Kirim Pendaftaran PPDB"}
            </span>
          </button>
        )}
      </div>
    </form>
  );
}
