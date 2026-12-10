"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Clock,
  FileQuestion,
  KeyRound,
  Play,
  ShieldAlert,
  CheckCircle2,
  Hourglass,
  CalendarClock,
  ArrowRight,
  Award,
} from "lucide-react";

export type StudentExamDisplayStatus =
  | "UPCOMING"
  | "OPEN"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "GRADED"
  | "MISSED";

export interface StudentExamListItem {
  id: string;
  title: string;
  description: string;
  category: string;
  categoryLabel: string;
  subjectName: string;
  classroomName: string;
  durationMinutes: number;
  questionCount: number;
  maxTabSwitches: number;
  requiresToken: boolean;
  showScore: boolean;
  scheduleLabel: string;
  displayStatus: StudentExamDisplayStatus;
  attempt: {
    id: string;
    status: string;
    extraMinutes: number;
    tabSwitchCount: number;
    autoScore: number | null;
    maxTotalPoints: number | null;
    finalScore: number | null;
  } | null;
}

function getStatusBadge(status: StudentExamDisplayStatus) {
  switch (status) {
    case "IN_PROGRESS":
      return {
        label: "Sedang Dikerjakan",
        className: "border border-amber-300 bg-amber-50 text-amber-800",
      };
    case "OPEN":
      return {
        label: "Sedang Dibuka",
        className: "border border-teal-200 bg-teal-50 text-teal-700",
      };
    case "UPCOMING":
      return {
        label: "Akan Datang",
        className: "border border-navy-900/15 bg-navy-50 text-navy-900",
      };
    case "SUBMITTED":
      return {
        label: "Selesai • Menunggu Koreksi Esai",
        className: "border border-teal-200 bg-teal-50 text-teal-800",
      };
    case "GRADED":
      return {
        label: "Selesai • Dinilai",
        className: "border border-emerald-200 bg-emerald-50 text-emerald-800",
      };
    case "MISSED":
      return {
        label: "Jadwal Berakhir",
        className: "border border-slate-200 bg-slate-100 text-slate-600",
      };
  }
}

export function SiswaExamListClient({
  exams,
}: {
  exams: StudentExamListItem[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<
    "ALL" | "ACTIVE" | "UPCOMING" | "FINISHED"
  >("ALL");
  const [tokens, setTokens] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredExams = exams.filter((exam) => {
    if (filter === "ACTIVE") {
      return (
        exam.displayStatus === "OPEN" || exam.displayStatus === "IN_PROGRESS"
      );
    }
    if (filter === "UPCOMING") {
      return exam.displayStatus === "UPCOMING";
    }
    if (filter === "FINISHED") {
      return (
        exam.displayStatus === "SUBMITTED" ||
        exam.displayStatus === "GRADED" ||
        exam.displayStatus === "MISSED"
      );
    }
    return true;
  });

  async function handleStartExam(exam: StudentExamListItem) {
    const tokenValue = (tokens[exam.id] ?? "").trim().toUpperCase();
    if (exam.requiresToken && !tokenValue) {
      setErrors((prev) => ({
        ...prev,
        [exam.id]: "Masukkan token ruang ujian dari Tutor terlebih dahulu.",
      }));
      return;
    }

    setLoadingId(exam.id);
    setErrors((prev) => ({ ...prev, [exam.id]: "" }));

    try {
      const res = await fetch(`/api/siswa/cbt/${exam.id}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: exam.requiresToken ? tokenValue : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setErrors((prev) => ({
          ...prev,
          [exam.id]: data.error ?? "Gagal memulai ujian.",
        }));
        return;
      }

      router.push(`/siswa/ujian/${exam.id}`);
    } catch {
      setErrors((prev) => ({
        ...prev,
        [exam.id]: "Koneksi jaringan terganggu. Silakan coba kembali.",
      }));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { key: "ALL" as const, label: "Semua Ujian" },
          { key: "ACTIVE" as const, label: "Aktif / Dikerjakan" },
          { key: "UPCOMING" as const, label: "Akan Datang" },
          { key: "FINISHED" as const, label: "Selesai" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`min-h-11 rounded-full px-4 text-xs font-semibold transition ${
              filter === tab.key
                ? "bg-navy-900 text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredExams.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Belum ada jadwal ujian CBT pada kategori ini.
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredExams.map((exam) => {
            const badge = getStatusBadge(exam.displayStatus);
            const isStarting = loadingId === exam.id;
            const errMsg = errors[exam.id];

            return (
              <div
                key={exam.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white">
                        {exam.categoryLabel}
                      </span>
                      <span className="font-bold text-teal-700">
                        {exam.subjectName}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600">
                        {exam.classroomName}
                      </span>
                      {exam.requiresToken && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          <KeyRound className="h-3 w-3" />
                          Pakai Token
                        </span>
                      )}
                    </div>

                    <h2 className="font-display text-lg font-extrabold text-slate-900">
                      {exam.title}
                    </h2>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}
                  >
                    {exam.displayStatus === "GRADED" && (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {exam.displayStatus === "SUBMITTED" && (
                      <Hourglass className="h-3.5 w-3.5" />
                    )}
                    {exam.displayStatus === "UPCOMING" && (
                      <CalendarClock className="h-3.5 w-3.5" />
                    )}
                    {badge.label}
                  </span>
                </div>

                {exam.description && (
                  <p className="mt-2 whitespace-pre-line text-sm text-slate-600">
                    {exam.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Clock className="h-3.5 w-3.5 text-navy-900" />
                    Durasi: <strong>{exam.durationMinutes} menit</strong>
                    {exam.attempt && exam.attempt.extraMinutes > 0 && (
                      <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-bold text-teal-700">
                        +{exam.attempt.extraMinutes} mnt
                      </span>
                    )}
                  </span>

                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <FileQuestion className="h-3.5 w-3.5 text-teal-700" />
                    Jumlah: <strong>{exam.questionCount} soal</strong>
                  </span>

                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                    {exam.maxTabSwitches > 0
                      ? `Maks ${exam.maxTabSwitches} pindah tab`
                      : "Tanpa batas pindah tab"}
                  </span>

                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <CalendarClock className="h-3.5 w-3.5 text-slate-500" />
                    {exam.scheduleLabel}
                  </span>
                </div>

                {errMsg && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {errMsg}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  {/* Left: Score or status helper */}
                  <div>
                    {(exam.displayStatus === "SUBMITTED" ||
                      exam.displayStatus === "GRADED") &&
                      exam.attempt && (
                        <>
                          {exam.showScore ? (
                            exam.displayStatus === "GRADED" &&
                            exam.attempt.finalScore !== null ? (
                              <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2">
                                <Award className="h-4 w-4 text-emerald-700" />
                                <span className="text-xs font-semibold text-emerald-900">
                                  Nilai Akhir:{" "}
                                  <strong className="text-base font-extrabold text-emerald-800">
                                    {exam.attempt.finalScore}
                                  </strong>{" "}
                                  / 100
                                </span>
                              </div>
                            ) : (
                              <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
                                <Hourglass className="h-4 w-4 text-teal-700" />
                                <span>
                                  Skor Objektif Sementara:{" "}
                                  <strong>
                                    {exam.attempt.autoScore ?? 0} /{" "}
                                    {exam.attempt.maxTotalPoints ?? 0} poin
                                  </strong>{" "}
                                  (Menunggu koreksi esai Tutor)
                                </span>
                              </div>
                            )
                          ) : (
                            <span className="text-xs font-medium text-slate-500">
                              Jawaban telah terekam di server PKBM.
                            </span>
                          )}
                        </>
                      )}

                    {exam.displayStatus === "IN_PROGRESS" && exam.attempt && (
                      <span className="text-xs font-medium text-amber-800">
                        Ujian sedang berlangsung
                        {exam.maxTabSwitches > 0
                          ? ` • Pindah tab tercatat: ${exam.attempt.tabSwitchCount}/${exam.maxTabSwitches}`
                          : ""}
                      </span>
                    )}

                    {exam.displayStatus === "UPCOMING" && (
                      <span className="text-xs text-slate-500">
                        Tombol mulai ujian akan aktif saat jadwal dibuka.
                      </span>
                    )}

                    {exam.displayStatus === "MISSED" && (
                      <span className="text-xs text-slate-500">
                        Hubungi Tutor mata pelajaran jika memerlukan ujian
                        susulan.
                      </span>
                    )}
                  </div>

                  {/* Right: Primary Action */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {exam.displayStatus === "IN_PROGRESS" && (
                      <Link
                        href={`/siswa/ujian/${exam.id}`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-600 px-5 text-sm font-bold text-white shadow-xs transition hover:bg-amber-700"
                      >
                        <span>Lanjutkan Ujian</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}

                    {exam.displayStatus === "OPEN" && (
                      <div className="flex flex-wrap items-center gap-2">
                        {exam.requiresToken && (
                          <input
                            type="text"
                            value={tokens[exam.id] ?? ""}
                            onChange={(e) =>
                              setTokens((prev) => ({
                                ...prev,
                                [exam.id]: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="TOKEN RUANG"
                            maxLength={20}
                            aria-label="Token Ruang Ujian"
                            className="min-h-11 w-40 rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:tracking-normal focus:border-navy-900 focus:outline-none"
                          />
                        )}
                        <button
                          type="button"
                          disabled={isStarting || exam.questionCount === 0}
                          onClick={() => handleStartExam(exam)}
                          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white shadow-xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Play className="h-4 w-4" />
                          <span>
                            {exam.questionCount === 0
                              ? "Soal Belum Siap"
                              : isStarting
                                ? "Menyiapkan..."
                                : "Mulai Ujian"}
                          </span>
                        </button>
                      </div>
                    )}

                    {(exam.displayStatus === "SUBMITTED" ||
                      exam.displayStatus === "GRADED") && (
                      <Link
                        href={`/siswa/ujian/${exam.id}`}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-navy-900 bg-white px-4 text-xs font-bold text-navy-900 transition hover:bg-navy-50"
                      >
                        <span>Ringkasan Hasil</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
