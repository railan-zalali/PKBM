"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  KeyRound,
  CalendarClock,
  Video,
  CheckCircle2,
  AlertTriangle,
  Award,
  BookOpen,
  Sparkles,
  X,
} from "lucide-react";
import { jpToSkk, type LearningMode } from "@/lib/skk";

export type StudentAttendanceStatus = "HADIR" | "IZIN" | "SAKIT" | "ALPHA" | null;

export interface SiswaSessionCardItem {
  id: string;
  teachingAssignmentId: string;
  subjectName: string;
  tutorName: string;
  title: string;
  mode: LearningMode;
  durationJp: number;
  scheduledAtIso: string;
  scheduledAtLabel: string;
  meetingUrl: string | null;
  notes: string | null;
  isCodeOpen: boolean;
  codeExpiresAtLabel: string | null;
  attendanceStatus: StudentAttendanceStatus;
}

export interface SiswaSubjectSkkSummary {
  teachingAssignmentId: string;
  subjectName: string;
  subjectCategory: string;
  tutorName: string;
  targetSkk: number;
  jpTatapMuka: number;
  skkTatapMuka: number;
  jpTutorial: number;
  skkTutorial: number;
  jpMandiri: number;
  skkMandiri: number;
  completedModulesCount: number;
  totalModulesCount: number;
  totalSkk: number;
}

function getModeStyle(mode: LearningMode) {
  switch (mode) {
    case "TATAP_MUKA":
      return {
        label: "TATAP MUKA",
        className: "bg-navy-50 text-navy-900 border border-navy-900/15",
      };
    case "TUTORIAL":
      return {
        label: "TUTORIAL",
        className: "bg-teal-50 text-teal-700 border border-teal-700/20",
      };
    case "MANDIRI":
      return {
        label: "MANDIRI",
        className: "bg-amber-50 text-amber-600 border border-amber-600/20",
      };
  }
}

function getAttendanceBadge(status: StudentAttendanceStatus) {
  switch (status) {
    case "HADIR":
      return {
        label: "HADIR",
        className: "bg-emerald-100 text-emerald-800",
      };
    case "IZIN":
      return {
        label: "IZIN",
        className: "bg-navy-50 text-navy-900",
      };
    case "SAKIT":
      return {
        label: "SAKIT",
        className: "bg-amber-100 text-amber-800",
      };
    case "ALPHA":
      return {
        label: "ALPHA",
        className: "bg-red-100 text-red-700",
      };
    default:
      return {
        label: "Belum Presensi",
        className: "bg-slate-100 text-slate-600",
      };
  }
}

function formatSkk(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, "");
}

export function SiswaJadwalClient({
  sessions,
  subjectSummaries,
}: {
  sessions: SiswaSessionCardItem[];
  subjectSummaries: SiswaSubjectSkkSummary[];
}) {
  const router = useRouter();
  const codeInputRef = useRef<HTMLInputElement | null>(null);
  const checkinBoxRef = useRef<HTMLDivElement | null>(null);

  const [codeInput, setCodeInput] = useState("");
  const [targetSession, setTargetSession] = useState<{
    id: string;
    title: string;
    subjectName: string;
  } | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
    skkEarned?: number;
  } | null>(null);

  const filteredSessions = useMemo(() => {
    if (subjectFilter === "ALL") return sessions;
    return sessions.filter((s) => s.teachingAssignmentId === subjectFilter);
  }, [sessions, subjectFilter]);

  const totalAchievedSkk = useMemo(() => {
    const sum = subjectSummaries.reduce((acc, s) => acc + s.totalSkk, 0);
    return Math.round(sum * 100) / 100;
  }, [subjectSummaries]);

  const totalTargetSkk = useMemo(
    () => subjectSummaries.reduce((acc, s) => acc + s.targetSkk, 0),
    [subjectSummaries],
  );

  function handleSelectSessionForCode(sess: SiswaSessionCardItem) {
    setTargetSession({
      id: sess.id,
      title: sess.title,
      subjectName: sess.subjectName,
    });
    setFeedback(null);
    checkinBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => {
      codeInputRef.current?.focus();
    }, 150);
  }

  async function handleCheckin(e: React.FormEvent) {
    e.preventDefault();
    const normalized = codeInput.trim().toUpperCase();
    if (!normalized) return;

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/siswa/attendance/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: normalized,
          ...(targetSession ? { sessionId: targetSession.id } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error ?? "Gagal melakukan check-in kehadiran.",
        });
        return;
      }

      const skkVal = Number(data.skkEarned ?? 0);
      setCodeInput("");
      setTargetSession(null);
      setFeedback({
        type: "ok",
        skkEarned: skkVal,
        text: data.alreadyCheckedIn
          ? `Kehadiran Anda pada sesi "${data.sessionTitle ?? "Kelas"}" sudah tercatat sebelumnya (+${formatSkk(skkVal)} SKK).`
          : `Check-in berhasil! Kehadiran pada "${data.sessionTitle ?? "Sesi Blended"}" (${data.subjectName ?? "Mapel"}) tercatat HADIR (+${formatSkk(skkVal)} SKK).`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Quick Check-in Box */}
      <section
        ref={checkinBoxRef}
        className="rounded-2xl border border-navy-900/20 bg-gradient-to-br from-navy-900 to-navy-800 p-5 text-white shadow-sm sm:p-6"
      >
        <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
          <div className="space-y-1.5 lg:col-span-6">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-50">
              <Sparkles className="h-3.5 w-3.5" />
              Presensi Mandiri Warga Belajar
            </p>
            <h2 className="font-display text-lg font-extrabold text-white sm:text-xl">
              Quick Check-in Kode Presensi Sesi
            </h2>
            <p className="text-xs text-white/80">
              Masukkan kode presensi dari Tutor saat mengikuti kelas Tatap Muka
              atau Tutorial Daring untuk mencatat kehadiran & konversi SKK otomatis.
            </p>

            {targetSession && (
              <div className="mt-2 inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-amber-50">
                <span>
                  Target Sesi: <strong>{targetSession.title}</strong> (
                  {targetSession.subjectName})
                </span>
                <button
                  type="button"
                  onClick={() => setTargetSession(null)}
                  className="rounded-full p-0.5 hover:bg-white/20"
                  aria-label="Batalkan target sesi spesifik"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={handleCheckin}
            className="flex flex-col gap-2.5 sm:flex-row lg:col-span-6"
          >
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={codeInputRef}
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="KODE PRESENSI (MIS. PKBM26)"
                maxLength={12}
                className="min-h-11 w-full rounded-xl border border-white/25 bg-white pr-3 pl-10 font-mono text-sm font-extrabold tracking-widest text-navy-900 uppercase placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !codeInput.trim()}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-700 px-5 text-xs font-bold text-white transition hover:bg-amber-800 disabled:opacity-50 sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              {busy ? "Memproses..." : "Check-in Kehadiran"}
            </button>
          </form>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-medium sm:text-sm ${
              feedback.type === "ok"
                ? "border-emerald-300/40 bg-emerald-50 text-emerald-900"
                : "border-red-300/40 bg-red-50 text-red-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              )}
              <span>{feedback.text}</span>
            </div>
            {feedback.type === "ok" && feedback.skkEarned !== undefined && (
              <span className="rounded-full bg-emerald-700 px-3 py-1 font-mono text-xs font-bold text-white">
                +{formatSkk(feedback.skkEarned)} SKK Diperoleh
              </span>
            )}
          </div>
        )}
      </section>

      {/* Daftar Jadwal Sesi Blended */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
              <CalendarClock className="h-5 w-5 text-navy-900" />
              Daftar Jadwal Sesi Blended ({filteredSessions.length})
            </h2>
            <p className="text-xs text-slate-500">
              Jadwal pertemuan Tatap Muka, Tutorial Daring (Zoom/Meet), dan sesi
              Mandiri terjadwal Rombel Anda.
            </p>
          </div>

          {subjectSummaries.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSubjectFilter("ALL")}
                className={`min-h-10 rounded-xl px-3.5 text-xs font-semibold transition ${
                  subjectFilter === "ALL"
                    ? "bg-navy-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Semua Mapel
              </button>
              {subjectSummaries.map((sub) => (
                <button
                  key={sub.teachingAssignmentId}
                  type="button"
                  onClick={() => setSubjectFilter(sub.teachingAssignmentId)}
                  className={`min-h-10 rounded-xl px-3.5 text-xs font-semibold transition ${
                    subjectFilter === sub.teachingAssignmentId
                      ? "bg-navy-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {sub.subjectName}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            Belum ada jadwal sesi pembelajaran pada filter mata pelajaran ini.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredSessions.map((sess) => {
              const modeStyle = getModeStyle(sess.mode);
              const attBadge = getAttendanceBadge(sess.attendanceStatus);
              const skkValue =
                Math.round(jpToSkk(sess.mode, sess.durationJp) * 100) / 100;
              const canSelfCheckin =
                sess.isCodeOpen && sess.attendanceStatus !== "HADIR";

              return (
                <div
                  key={sess.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${modeStyle.className}`}
                        >
                          {modeStyle.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono font-bold text-slate-800">
                          {sess.durationJp} JP • {formatSkk(skkValue)} SKK
                        </span>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${attBadge.className}`}
                      >
                        {attBadge.label}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-teal-700">
                        {sess.subjectName}{" "}
                        <span className="font-normal text-slate-500">
                          • Tutor: {sess.tutorName}
                        </span>
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                        {sess.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {sess.scheduledAtLabel}
                      </p>
                    </div>

                    {sess.notes && (
                      <p className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        {sess.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    {sess.meetingUrl ? (
                      <a
                        href={sess.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        <Video className="h-4 w-4" />
                        Gabung Zoom/Meet
                      </a>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        {sess.mode === "TATAP_MUKA"
                          ? "Ruang Belajar PKBM"
                          : "Sesi Terjadwal"}
                      </span>
                    )}

                    {canSelfCheckin && (
                      <button
                        type="button"
                        onClick={() => handleSelectSessionForCode(sess)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Isi Kode Presensi
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Rincian Akumulasi SKK per Mata Pelajaran */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Konversi Beban Belajar Pendidikan Kesetaraan
            </p>
            <h2 className="mt-0.5 flex items-center gap-2 font-display text-lg font-bold text-slate-900">
              <Award className="h-5 w-5 text-navy-900" />
              Rincian Akumulasi SKK per Mata Pelajaran
            </h2>
          </div>

          <div className="rounded-xl bg-navy-50 px-4 py-2 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Total Akumulasi Semester
            </p>
            <p className="font-mono text-base font-extrabold text-navy-900">
              {formatSkk(totalAchievedSkk)} / {totalTargetSkk} SKK
            </p>
          </div>
        </div>

        {subjectSummaries.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            Belum ada mata pelajaran aktif di Rombel Anda.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {subjectSummaries.map((sub) => {
              const pct =
                sub.targetSkk > 0
                  ? Math.min(100, Math.round((sub.totalSkk / sub.targetSkk) * 100))
                  : 0;

              return (
                <div
                  key={sub.teachingAssignmentId}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          sub.subjectCategory === "PEMBERDAYAAN_P5"
                            ? "bg-amber-50 text-amber-700 border border-amber-600/20"
                            : "bg-navy-50 text-navy-900 border border-navy-900/15"
                        }`}
                      >
                        {sub.subjectCategory === "PEMBERDAYAAN_P5"
                          ? "Pemberdayaan & P5"
                          : "Mata Pelajaran Umum"}
                      </span>
                      <h3 className="mt-1.5 font-display text-base font-bold text-slate-900">
                        {sub.subjectName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Tutor: {sub.tutorName}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-mono text-base font-extrabold text-navy-900">
                        {formatSkk(sub.totalSkk)}{" "}
                        <span className="text-xs font-semibold text-slate-500">
                          / {sub.targetSkk} SKK
                        </span>
                      </p>
                      <p
                        className={`font-mono text-xs font-bold ${
                          pct >= 100 ? "text-emerald-700" : "text-teal-700"
                        }`}
                      >
                        {pct}% Tercapai
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 100 ? "bg-emerald-600" : "bg-teal-700"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Breakdown 3 Moda */}
                  <div className="mt-3.5 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                      <p className="text-[10px] font-bold text-slate-500">
                        JP Tatap Muka (÷1)
                      </p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-navy-900">
                        {formatSkk(sub.skkTatapMuka)} SKK
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {sub.jpTatapMuka} JP Hadir
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                      <p className="text-[10px] font-bold text-slate-500">
                        JP Tutorial (÷2)
                      </p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-teal-700">
                        {formatSkk(sub.skkTutorial)} SKK
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {sub.jpTutorial} JP Hadir
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                      <p className="text-[10px] font-bold text-slate-500">
                        JP Modul Mandiri Selesai (÷3)
                      </p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-amber-600">
                        {formatSkk(sub.skkMandiri)} SKK
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {sub.jpMandiri} JP ({sub.completedModulesCount}/
                        {sub.totalModulesCount} modul)
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex justify-end">
                    <Link
                      href={`/siswa/kelas/${sub.teachingAssignmentId}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Pelajari Modul Mandiri →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
