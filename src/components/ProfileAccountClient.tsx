"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Lock,
  Save,
  KeyRound,
  Smartphone,
  Send,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export function ProfileAccountClient({
  role,
  name,
  email,
  initialPhone,
  studentInfo,
  tutorInfo,
}: {
  role: "WARGA_BELAJAR" | "TUTOR";
  name: string;
  email: string;
  initialPhone: string;
  studentInfo?: {
    nisn: string;
    nik: string;
    birthPlace: string;
    birthDate: string;
    motherName: string;
    address: string;
    fundingType: string;
  };
  tutorInfo?: {
    nuptk: string;
    education: string;
    specialization: string;
    bio: string;
  };
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(initialPhone);
  const [address, setAddress] = useState(studentInfo?.address ?? "");
  const [education, setEducation] = useState(tutorInfo?.education ?? "");
  const [specialization, setSpecialization] = useState(
    tutorInfo?.specialization ?? "",
  );
  const [bio, setBio] = useState(tutorInfo?.bio ?? "");

  const [correctionMsg, setCorrectionMsg] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [canInstallPwa, setCanInstallPwa] = useState(false);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  useEffect(() => {
    const syncPrompt = () => {
      setCanInstallPwa(Boolean(window.__pkbmDeferredInstallPrompt));
    };
    syncPrompt();
    window.addEventListener("pkbm-pwa-ready", syncPrompt);
    return () => window.removeEventListener("pkbm-pwa-ready", syncPrompt);
  }, []);

  async function callProfileApi(payload: unknown, okText: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal menyimpan." });
        return false;
      }
      setNotice({ type: "ok", text: okText });
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function triggerInstallPwa() {
    const promptEvt = window.__pkbmDeferredInstallPrompt;
    if (!promptEvt) return;
    await promptEvt.prompt();
    await promptEvt.userChoice;
    window.__pkbmDeferredInstallPrompt = null;
    setCanInstallPwa(false);
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Biodata Terverifikasi Dapodik (Read-Only untuk Warga Belajar) */}
      {role === "WARGA_BELAJAR" && studentInfo && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-navy-900">
            <Lock className="h-4 w-4" />
            <h2 className="font-display text-base font-bold">
              Biodata Terverifikasi Dapodik (Terkunci / Read-Only)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Demi menjaga sinkronisasi ijazah & Dapodik Kemendikdasmen, kolom di
            bawah ini dikunci. Gunakan tombol koreksi jika terdapat salah eja.
          </p>

          <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Nama Sesuai Ijazah/Akta</dt>
              <dd className="font-semibold text-slate-900">{name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">NISN / NIK</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {studentInfo.nisn} / {studentInfo.nik}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Tempat, Tanggal Lahir</dt>
              <dd className="font-semibold text-slate-900">
                {studentInfo.birthPlace}, {studentInfo.birthDate}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Nama Ibu Kandung</dt>
              <dd className="font-semibold text-slate-900">
                {studentInfo.motherName}
              </dd>
            </div>
          </dl>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callProfileApi(
                {
                  action: "requestDapodikCorrection",
                  message: correctionMsg,
                },
                "Permohonan koreksi biodata telah tercatat di Audit Log Operator PKBM.",
              );
              if (ok) setCorrectionMsg("");
            }}
            className="mt-4 flex flex-col gap-2 sm:flex-row"
          >
            <input
              required
              value={correctionMsg}
              onChange={(e) => setCorrectionMsg(e.target.value)}
              placeholder="Ajukan koreksi data Dapodik (mis. perbaikan ejaan tempat lahir)..."
              className="min-h-10 flex-1 rounded-xl border border-slate-300 px-3 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-navy-900 px-4 text-xs font-semibold text-navy-900 hover:bg-navy-50"
            >
              <Send className="h-3.5 w-3.5" /> Ajukan Koreksi Data
            </button>
          </form>
        </section>
      )}

      {/* Kontak & Profil yang Dapat Diedit */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          callProfileApi(
            {
              action: "updateProfile",
              phone,
              ...(role === "WARGA_BELAJAR" ? { address } : {}),
              ...(role === "TUTOR"
                ? { education, specialization, bio }
                : {}),
            },
            "Profil kontak berhasil diperbarui.",
          );
        }}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="font-display text-base font-bold text-slate-900">
          Kontak & Profil Akun ({email})
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nomor WhatsApp / HP Aktif
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>

          {role === "WARGA_BELAJAR" && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Alamat Domisili Saat Ini
              </label>
              <textarea
                rows={2}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          )}

          {role === "TUTOR" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pendidikan Terakhir
                </label>
                <input
                  required
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Spesialisasi Pengajaran & P5
                </label>
                <input
                  required
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Bio Fasilitator
                </label>
                <textarea
                  rows={2}
                  required
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </>
          )}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
        >
          <Save className="h-3.5 w-3.5" /> Simpan Perubahan Profil
        </button>
      </form>

      {/* Ubah Kata Sandi */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await callProfileApi(
            {
              action: "changePassword",
              currentPassword,
              newPassword,
            },
            "Kata sandi Anda berhasil diperbarui.",
          );
          if (ok) {
            setCurrentPassword("");
            setNewPassword("");
          }
        }}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
          <KeyRound className="h-4 w-4 text-teal-700" />
          Ubah Kata Sandi Akun
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Kata Sandi Saat Ini *
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Kata Sandi Baru (Minimal 6 Karakter) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
        >
          Perbarui Kata Sandi
        </button>
      </form>

      {/* Instalasi Aplikasi PWA & Mode Hemat Kuota */}
      <section className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-0.5 h-6 w-6 shrink-0 text-teal-700" />
            <div>
              <h2 className="font-display text-base font-bold text-teal-950">
                Pasang Aplikasi LMS PKBM di Layar Utama HP (PWA)
              </h2>
              <p className="mt-1 text-xs text-teal-900">
                Akses lebih cepat seperti aplikasi Android/iOS tanpa lewat Play
                Store, hemat kuota, dan modul teks yang sudah dibuka tetap bisa
                dibaca saat sinyal lemah.
              </p>
              {!canInstallPwa && (
                <p className="mt-1.5 text-[11px] text-teal-800">
                  Tip: Di Chrome Android pilih menu <strong>⋮ → Tambahkan ke Layar Utama</strong>; di Safari iPhone pilih <strong>Bagikan → Tambah ke Layar Utama</strong>.
                </p>
              )}
            </div>
          </div>

          {canInstallPwa && (
            <button
              type="button"
              onClick={triggerInstallPwa}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
            >
              Pasang Aplikasi Sekarang
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
