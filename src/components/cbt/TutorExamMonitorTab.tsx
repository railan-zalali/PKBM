"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  MonitorCheck,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import {
  formatDateTimeId,
  type CbtNotice,
  type TutorExamAttemptItem,
  type TutorExamEssayQuestion,
  type TutorExamItem,
} from "./types";

export function TutorExamMonitorTab({
  exams,
  monitorExamId,
  setMonitorExamId,
  busy,
  setBusy,
  setNotice,
}: {
  exams: TutorExamItem[];
  monitorExamId: string;
  setMonitorExamId: (id: string) => void;
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (n: CbtNotice) => void;
}) {
  const router = useRouter();
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(
    null,
  );
  const [essayDrafts, setEssayDrafts] = useState<
    Record<string, { earnedPoints: string; tutorFeedback: string }>
  >({});

  const monitoredExam = useMemo(
    () => exams.find((e) => e.id === monitorExamId) ?? exams[0] ?? null,
    [exams, monitorExamId],
  );

  function getEssayDraft(
    attempt: TutorExamAttemptItem,
    eq: TutorExamEssayQuestion,
  ) {
    const key = `${attempt.id}:${eq.id}`;
    if (essayDrafts[key]) return essayDrafts[key];
    const existingAns = attempt.answers.find((a) => a.questionId === eq.id);
    return {
      earnedPoints:
        existingAns?.earnedPoints !== null &&
        existingAns?.earnedPoints !== undefined
          ? String(existingAns.earnedPoints)
          : String(existingAns?.answerText ? eq.points : 0),
      tutorFeedback: existingAns?.tutorFeedback ?? "",
    };
  }

  function updateEssayDraft(
    attempt: TutorExamAttemptItem,
    eq: TutorExamEssayQuestion,
    patch: Partial<{ earnedPoints: string; tutorFeedback: string }>,
  ) {
    const key = `${attempt.id}:${eq.id}`;
    const current = getEssayDraft(attempt, eq);
    setEssayDrafts((prev) => ({
      ...prev,
      [key]: { ...current, ...patch },
    }));
  }

  async function handleExtendAttemptTime(attempt: TutorExamAttemptItem) {
    const isAlreadySubmitted = attempt.status !== "IN_PROGRESS";
    const confirmMsg = isAlreadySubmitted
      ? `Sesi ${attempt.studentName} sudah berstatus dikumpulkan (${attempt.status}). Tambahkan +15 Menit Darurat dan BUKA KEMBALI sesi agar Warga Belajar dapat melanjutkan pengerjaan?`
      : `Tambahkan +15 Menit Darurat untuk sesi ujian ${attempt.studentName}?`;

    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/cbt/attempts/${attempt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "extendTime",
          addMinutes: 15,
          reopen: isAlreadySubmitted,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal menambah waktu sesi ujian.",
        });
        return;
      }
      setNotice({
        type: "ok",
        text: isAlreadySubmitted
          ? `+15 Menit Darurat diberikan & sesi ${attempt.studentName} dibuka kembali.`
          : `+15 Menit Darurat berhasil ditambahkan untuk ${attempt.studentName}.`,
      });
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetAttempt(attempt: TutorExamAttemptItem) {
    if (
      !window.confirm(
        `DARURAT: Reset sesi ujian "${attempt.studentName}"? Seluruh jawaban pada sesi ini akan dihapus agar Warga Belajar dapat mengulang ujian dari awal.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/cbt/attempts/${attempt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resetAttempt" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal mereset sesi ujian.",
        });
        return;
      }
      setNotice({
        type: "ok",
        text: `Sesi ujian ${attempt.studentName} berhasil direset. Warga Belajar dapat memulai ulang ujian.`,
      });
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  async function handleGradeEssays(
    attempt: TutorExamAttemptItem,
    exam: TutorExamItem,
  ) {
    if (exam.essayQuestions.length === 0) return;

    const grades = exam.essayQuestions.map((eq) => {
      const draft = getEssayDraft(attempt, eq);
      const numeric = Number(draft.earnedPoints);
      return {
        questionId: eq.id,
        earnedPoints: Number.isFinite(numeric) ? numeric : 0,
        tutorFeedback: draft.tutorFeedback.trim() || null,
      };
    });

    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/cbt/attempts/${attempt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "gradeEssays",
          grades,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        totals?: { finalScore: number | null };
      };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal menyimpan penilaian esai.",
        });
        return;
      }

      const scoreText =
        data.totals?.finalScore !== null &&
        data.totals?.finalScore !== undefined
          ? `Nilai akhir: ${data.totals.finalScore}`
          : "Tersimpan";
      setNotice({
        type: "ok",
        text: `Koreksi esai ${attempt.studentName} berhasil disimpan (${scoreText}).`,
      });
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  if (exams.length === 0 || !monitoredExam) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <MonitorCheck className="mx-auto h-9 w-9 text-slate-400" />
        <p className="mt-2 text-sm font-bold text-slate-800">
          Belum ada ruang ujian CBT untuk dipantau
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Buat jadwal ujian terlebih dahulu pada tab Jadwal & Ruang CBT.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-teal-700">
              Pilih Ruang Ujian CBT untuk Dipantau
            </label>
            <select
              value={monitoredExam.id}
              onChange={(e) => {
                setMonitorExamId(e.target.value);
                setExpandedAttemptId(null);
              }}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900"
            >
              {exams.map((ex) => {
                const waiting = ex.attempts.filter(
                  (a) => a.status === "SUBMITTED",
                ).length;
                return (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} — {ex.classroomName} ({ex.attempts.length} Peserta
                    {waiting > 0 ? ` • ${waiting} Menunggu Esai` : ""})
                  </option>
                );
              })}
            </select>
          </div>

          <button
            type="button"
            onClick={() => router.refresh()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Segarkan Status Live</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-navy-50 p-3">
            <p className="text-[11px] font-bold uppercase text-navy-800">
              Sedang Mengerjakan
            </p>
            <p className="mt-1 text-xl font-extrabold text-navy-900">
              {
                monitoredExam.attempts.filter((a) => a.status === "IN_PROGRESS")
                  .length
              }
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3">
            <p className="text-[11px] font-bold uppercase text-amber-700">
              Menunggu Koreksi Esai
            </p>
            <p className="mt-1 text-xl font-extrabold text-amber-700">
              {
                monitoredExam.attempts.filter((a) => a.status === "SUBMITTED")
                  .length
              }
            </p>
          </div>
          <div className="rounded-xl bg-teal-50 p-3">
            <p className="text-[11px] font-bold uppercase text-teal-700">
              Selesai Dinilai
            </p>
            <p className="mt-1 text-xl font-extrabold text-teal-700">
              {
                monitoredExam.attempts.filter((a) => a.status === "GRADED")
                  .length
              }
            </p>
          </div>
          <div className="rounded-xl bg-slate-100 p-3">
            <p className="text-[11px] font-bold uppercase text-slate-600">
              Token / Anti-Curang
            </p>
            <p className="mt-1 font-mono text-sm font-extrabold text-slate-900">
              {monitoredExam.accessToken || "TANPA TOKEN"} • Maks{" "}
              {monitoredExam.maxTabSwitches}x Tab
            </p>
          </div>
        </div>
      </div>

      {monitoredExam.attempts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Clock className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-2 text-sm font-bold text-slate-800">
            Belum ada Warga Belajar yang memulai sesi ujian ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Saat Warga Belajar masuk ke ruang CBT, status pengerjaan, log pindah
            tab, dan tombol darurat akan tampil di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {monitoredExam.attempts.map((attempt) => {
            const hasEssays = monitoredExam.essayQuestions.length > 0;
            const isEssayPanelOpen =
              expandedAttemptId === attempt.id ||
              (attempt.status === "SUBMITTED" && hasEssays);

            return (
              <div
                key={attempt.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">
                        {attempt.studentName}
                      </h3>
                      <span className="text-xs font-medium text-slate-500">
                        NISN {attempt.studentNisn}
                      </span>

                      {attempt.status === "IN_PROGRESS" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-extrabold text-navy-900">
                          <span className="h-2 w-2 rounded-full bg-navy-800" />
                          IN_PROGRESS • Sedang Mengerjakan
                        </span>
                      )}
                      {attempt.status === "SUBMITTED" && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-extrabold text-amber-700">
                          SUBMITTED • Menunggu Esai
                        </span>
                      )}
                      {attempt.status === "GRADED" && (
                        <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-extrabold text-teal-700">
                          GRADED • Selesai Dinilai
                        </span>
                      )}

                      {attempt.extraMinutes > 0 && (
                        <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs font-bold text-navy-800">
                          +{attempt.extraMinutes} mnt darurat
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        Mulai:{" "}
                        <strong>{formatDateTimeId(attempt.startedAtIso)}</strong>
                      </span>
                      <span>
                        Kumpul:{" "}
                        <strong>
                          {formatDateTimeId(attempt.submittedAtIso)}
                        </strong>
                      </span>
                      <span>
                        Skor Objektif: <strong>{attempt.autoScore}</strong> poin
                      </span>
                      {hasEssays && (
                        <span>
                          Skor Esai: <strong>{attempt.manualScore}</strong> poin
                        </span>
                      )}
                    </div>

                    {attempt.tabSwitchCount > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-xs text-amber-900">
                        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
                        <span className="font-bold">
                          Peringatan Pindah Tab/Jendela: {attempt.tabSwitchCount}x
                          {monitoredExam.maxTabSwitches > 0
                            ? ` / Maks ${monitoredExam.maxTabSwitches}x`
                            : ""}
                        </span>
                        {attempt.violationTimestamps.length > 0 && (
                          <span className="text-[11px] text-amber-800">
                            (Log:{" "}
                            {attempt.violationTimestamps
                              .slice(-3)
                              .map((ts) => formatDateTimeId(ts))
                              .join(", ")}
                            )
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-center">
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        Nilai Akhir (0–100)
                      </p>
                      <p className="text-lg font-extrabold text-slate-900">
                        {attempt.finalScore !== null ? attempt.finalScore : "—"}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleExtendAttemptTime(attempt)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      title="Tambah 15 menit waktu darurat (dan buka kembali jika terlanjur tertutup)"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>+15 Menit Darurat</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResetAttempt(attempt)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      title="Hapus sesi pengerjaan agar Warga Belajar bisa mengulang ujian"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Sesi</span>
                    </button>

                    {hasEssays && attempt.status !== "IN_PROGRESS" && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedAttemptId(
                            expandedAttemptId === attempt.id
                              ? "__CLOSED__"
                              : attempt.id,
                          )
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-xs font-bold text-white hover:bg-navy-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Koreksi Esai</span>
                      </button>
                    )}
                  </div>
                </div>

                {hasEssays &&
                  attempt.status !== "IN_PROGRESS" &&
                  isEssayPanelOpen &&
                  expandedAttemptId !== "__CLOSED__" && (
                    <div className="mt-4 space-y-3 rounded-2xl border border-navy-200 bg-navy-50/40 p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-extrabold text-navy-900">
                          Panel Koreksi Jawaban Esai — {attempt.studentName}
                        </h4>
                        <span className="text-xs font-semibold text-slate-600">
                          {monitoredExam.essayQuestions.length} Butir Esai
                        </span>
                      </div>

                      <div className="space-y-3">
                        {monitoredExam.essayQuestions.map((eq) => {
                          const ans = attempt.answers.find(
                            (a) => a.questionId === eq.id,
                          );
                          const draft = getEssayDraft(attempt, eq);

                          return (
                            <div
                              key={eq.id}
                              className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <p className="text-xs font-bold text-slate-900">
                                  Soal #{eq.orderIndex}: {eq.prompt}
                                </p>
                                <span className="shrink-0 rounded-lg bg-teal-50 px-2.5 py-0.5 text-xs font-extrabold text-teal-700">
                                  Maks. {eq.points} Poin
                                </span>
                              </div>

                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                  <p className="text-[11px] font-bold uppercase text-slate-500">
                                    Jawaban Warga Belajar
                                  </p>
                                  {ans?.answerText ? (
                                    <p className="mt-1 whitespace-pre-line text-xs font-medium text-slate-900">
                                      {ans.answerText}
                                    </p>
                                  ) : (
                                    <p className="mt-1 text-xs italic text-slate-400">
                                      Tidak dijawab oleh Warga Belajar.
                                    </p>
                                  )}
                                </div>

                                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                                  <p className="text-[11px] font-bold uppercase text-amber-800">
                                    Rubrik / Kunci Referensi Tutor
                                  </p>
                                  <p className="mt-1 whitespace-pre-line text-xs text-amber-950">
                                    {eq.rubric}
                                  </p>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                <div className="sm:col-span-3">
                                  <label className="mb-1 block text-xs font-bold text-slate-700">
                                    Skor Esai (0 – {eq.points})
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={eq.points}
                                    step="0.5"
                                    value={draft.earnedPoints}
                                    onChange={(e) =>
                                      updateEssayDraft(attempt, eq, {
                                        earnedPoints: e.target.value,
                                      })
                                    }
                                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-extrabold text-slate-900"
                                  />
                                </div>
                                <div className="sm:col-span-9">
                                  <label className="mb-1 block text-xs font-bold text-slate-700">
                                    Catatan Umpan Balik Tutor (Opsional)
                                  </label>
                                  <input
                                    type="text"
                                    value={draft.tutorFeedback}
                                    onChange={(e) =>
                                      updateEssayDraft(attempt, eq, {
                                        tutorFeedback: e.target.value,
                                      })
                                    }
                                    placeholder="Contoh: Penjelasan sudah tepat, tambahkan contoh penerapan..."
                                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-900"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleGradeEssays(attempt, monitoredExam)
                          }
                          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 text-xs font-extrabold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            {busy
                              ? "Menyimpan..."
                              : "Simpan Nilai Esai & Hitung Nilai Akhir (0–100)"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
