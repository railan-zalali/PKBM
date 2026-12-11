"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Flag,
  LayoutGrid,
  Loader2,
  Send,
  ShieldAlert,
  Square,
  WifiOff,
  X,
} from "lucide-react";
import type { ChoiceOption, QuestionType } from "@/lib/cbt";

export interface SafeCbtQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  points: number;
  options: ChoiceOption[];
}

export interface InitialAnswerEntry {
  answer: unknown;
  isDoubtful: boolean;
  updatedAtMs: number;
}

interface LocalAnswerEntry {
  answer: unknown;
  isDoubtful: boolean;
  updatedAtMs: number;
  dirty?: boolean;
}

interface StoredDraftPayload {
  updatedAtMs: number;
  items: Record<string, LocalAnswerEntry>;
}

export interface CbtExamRoomProps {
  examId: string;
  attemptId: string;
  examTitle: string;
  subjectName: string;
  categoryLabel: string;
  initialRemainingSeconds: number;
  maxTabSwitches: number;
  initialTabSwitchCount: number;
  questions: SafeCbtQuestion[];
  initialAnswers: Record<string, InitialAnswerEntry>;
}

export function isAnswerFilled(answer: unknown): boolean {
  if (answer === null || answer === undefined) return false;
  if (typeof answer === "string") return answer.trim().length > 0;
  if (Array.isArray(answer)) return answer.length > 0;
  return Boolean(answer);
}

function getQuestionTypeLabel(type: QuestionType): string {
  switch (type) {
    case "PG":
      return "Pilihan Ganda";
    case "PG_KOMPLEKS":
      return "Pilihan Ganda Kompleks";
    case "ISIAN_SINGKAT":
      return "Isian Singkat";
    case "ESAI":
      return "Esai / Uraian";
  }
}

const PROMPT_SIZE_CLASSES = [
  "text-base leading-relaxed",
  "text-lg leading-relaxed",
  "text-xl leading-loose",
] as const;

const OPTION_SIZE_CLASSES = [
  "text-sm sm:text-base",
  "text-base sm:text-lg",
  "text-lg sm:text-xl",
] as const;

export function CbtExamRoom({
  examId,
  attemptId,
  examTitle,
  subjectName,
  categoryLabel,
  initialRemainingSeconds,
  maxTabSwitches,
  initialTabSwitchCount,
  questions,
  initialAnswers,
}: CbtExamRoomProps) {
  const router = useRouter();
  const storageKey = `pkbm_cbt_${attemptId}`;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [fontLevel, setFontLevel] = useState<0 | 1 | 2>(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [answers, setAnswers] = useState<Record<string, LocalAnswerEntry>>(
    () => {
      const seed: Record<string, LocalAnswerEntry> = {};
      for (const [qId, val] of Object.entries(initialAnswers)) {
        seed[qId] = {
          answer: val.answer,
          isDoubtful: val.isDoubtful,
          updatedAtMs: val.updatedAtMs,
          dirty: false,
        };
      }
      return seed;
    },
  );
  const answersRef = useRef<Record<string, LocalAnswerEntry>>(answers);

  const [remainingSeconds, setRemainingSeconds] = useState(
    initialRemainingSeconds,
  );
  const deadlineMsRef = useRef<number>(
    Date.now() + initialRemainingSeconds * 1000,
  );

  const [syncStatus, setSyncStatus] = useState<"saved" | "saving" | "offline">(
    "saved",
  );
  const [tabSwitchCount, setTabSwitchCount] = useState(initialTabSwitchCount);
  const [violationModal, setViolationModal] = useState<{
    count: number;
    max: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFlushingRef = useRef(false);
  const needsReflushRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const hasAutoSubmittedRef = useRef(false);
  const lastViolationAtRef = useRef(0);

  const validQuestionIds = useMemo(
    () => new Set(questions.map((q) => q.id)),
    [questions],
  );

  const writeLocalStorage = useCallback(
    (nextMap: Record<string, LocalAnswerEntry>) => {
      try {
        const payload: StoredDraftPayload = {
          updatedAtMs: Date.now(),
          items: nextMap,
        };
        localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors safely
      }
    },
    [storageKey],
  );

  const flushDirty = useCallback(async () => {
    if (isSubmittingRef.current || hasAutoSubmittedRef.current) return;

    if (isFlushingRef.current) {
      needsReflushRef.current = true;
      return;
    }

    const snapshot = answersRef.current;
    const dirtyBatch = Object.entries(snapshot)
      .filter(([qId, entry]) => entry.dirty && validQuestionIds.has(qId))
      .map(([questionId, entry]) => ({ questionId, entry }));

    if (dirtyBatch.length === 0) {
      setSyncStatus(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "offline"
          : "saved",
      );
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }

    isFlushingRef.current = true;
    setSyncStatus("saving");

    try {
      const res = await fetch(`/api/siswa/cbt/${examId}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: dirtyBatch.map((b) => ({
            questionId: b.questionId,
            answer: b.entry.answer,
            isDoubtful: b.entry.isDoubtful,
          })),
        }),
      });

      if (res.ok) {
        const nextMap = { ...answersRef.current };
        for (const item of dirtyBatch) {
          const current = nextMap[item.questionId];
          if (current && current.updatedAtMs === item.entry.updatedAtMs) {
            nextMap[item.questionId] = { ...current, dirty: false };
          }
        }
        answersRef.current = nextMap;
        setAnswers(nextMap);
        writeLocalStorage(nextMap);
        setSyncStatus("saved");
      } else {
        const errData = (await res.json().catch(() => ({}))) as {
          expired?: boolean;
          alreadyFinished?: boolean;
        };
        if (errData.expired || errData.alreadyFinished) {
          hasAutoSubmittedRef.current = true;
          try {
            localStorage.removeItem(storageKey);
          } catch {}
          router.refresh();
          return;
        }
        setSyncStatus("offline");
      }
    } catch {
      setSyncStatus("offline");
    } finally {
      isFlushingRef.current = false;
      if (needsReflushRef.current) {
        needsReflushRef.current = false;
        void flushDirty();
      }
    }
  }, [examId, router, storageKey, validQuestionIds, writeLocalStorage]);

  const scheduleSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    setSyncStatus("saving");
    debounceTimerRef.current = setTimeout(() => {
      void flushDirty();
    }, 600);
  }, [flushDirty]);

  // Hydrate newer or dirty localStorage draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredDraftPayload;
      if (!parsed || typeof parsed !== "object" || !parsed.items) return;

      let hasChanges = false;
      let hasDirty = false;
      const merged: Record<string, LocalAnswerEntry> = {
        ...answersRef.current,
      };

      for (const [qId, localItem] of Object.entries(parsed.items)) {
        if (!validQuestionIds.has(qId) || !localItem) continue;
        const serverItem = merged[qId];
        const serverTs = serverItem?.updatedAtMs ?? 0;
        if (localItem.dirty || (localItem.updatedAtMs ?? 0) > serverTs) {
          const shouldMarkDirty =
            Boolean(localItem.dirty) ||
            JSON.stringify(localItem.answer ?? null) !==
              JSON.stringify(serverItem?.answer ?? null) ||
            Boolean(localItem.isDoubtful) !==
              Boolean(serverItem?.isDoubtful);

          merged[qId] = {
            answer: localItem.answer ?? null,
            isDoubtful: Boolean(localItem.isDoubtful),
            updatedAtMs: localItem.updatedAtMs || Date.now(),
            dirty: shouldMarkDirty,
          };
          hasChanges = true;
          if (shouldMarkDirty) hasDirty = true;
        }
      }

      if (hasChanges) {
        answersRef.current = merged;
        setAnswers(merged);
        writeLocalStorage(merged);
      }

      if (hasDirty) {
        if (navigator.onLine) {
          void flushDirty();
        } else {
          setSyncStatus("offline");
        }
      }
    } catch {
      // Ignore malformed localStorage entries
    }
  }, [flushDirty, storageKey, validQuestionIds, writeLocalStorage]);

  // Online / Offline listeners for automatic resync
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!navigator.onLine) {
      setSyncStatus("offline");
    }

    const onOnline = () => {
      void flushDirty();
    };
    const onOffline = () => {
      setSyncStatus("offline");
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [flushDirty]);

  const handleFinalSubmit = useCallback(
    async (isTimeout = false) => {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setSubmitting(true);
      setSubmitError(null);

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      const fullItems = questions.map((q) => {
        const entry = answersRef.current[q.id];
        return {
          questionId: q.id,
          answer: entry ? entry.answer : null,
          isDoubtful: entry ? entry.isDoubtful : false,
        };
      });

      try {
        const res = await fetch(`/api/siswa/cbt/${examId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: fullItems }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };

        if (!res.ok || !data.ok) {
          isSubmittingRef.current = false;
          if (isTimeout) hasAutoSubmittedRef.current = false;
          setSubmitting(false);
          setSubmitError(
            data.error ??
              "Gagal mengumpulkan ujian. Pastikan perangkat terhubung ke internet lalu coba lagi.",
          );
          return;
        }

        try {
          localStorage.removeItem(storageKey);
        } catch {}

        setConfirmOpen(false);
        router.refresh();
      } catch {
        isSubmittingRef.current = false;
        if (isTimeout) hasAutoSubmittedRef.current = false;
        setSubmitting(false);
        setSubmitError(
          "Koneksi terputus saat mengirim ujian. Jawaban tetap aman tersimpan di perangkat — nyalakan data seluler/Wi-Fi lalu tekan Kumpulkan kembali.",
        );
      }
    },
    [examId, questions, router, storageKey],
  );

  // Sync deadline when server remaining seconds prop updates
  useEffect(() => {
    deadlineMsRef.current = Date.now() + initialRemainingSeconds * 1000;
    setRemainingSeconds(initialRemainingSeconds);
  }, [initialRemainingSeconds]);

  // Live countdown timer + auto-submit at 00:00
  useEffect(() => {
    if (initialRemainingSeconds <= 0 && !hasAutoSubmittedRef.current) {
      hasAutoSubmittedRef.current = true;
      void handleFinalSubmit(true);
      return;
    }

    const timer = setInterval(() => {
      const nextRemaining = Math.max(
        0,
        Math.ceil((deadlineMsRef.current - Date.now()) / 1000),
      );
      setRemainingSeconds(nextRemaining);

      if (nextRemaining <= 0 && !hasAutoSubmittedRef.current) {
        hasAutoSubmittedRef.current = true;
        clearInterval(timer);
        void handleFinalSubmit(true);
      }
    }, 500);

    return () => clearInterval(timer);
  }, [handleFinalSubmit, initialRemainingSeconds]);

  // Activate PortalShell distraction-free focus mode while inside active CBT exam
  useEffect(() => {
    document.body.dataset.cbtFocus = "true";
    window.dispatchEvent(new Event("pkbm-cbt-focus-change"));
    return () => {
      delete document.body.dataset.cbtFocus;
      window.dispatchEvent(new Event("pkbm-cbt-focus-change"));
    };
  }, []);

  // Keyboard Escape handler for CBT dialogs & drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (violationModal) {
        setViolationModal(null);
      } else if (confirmOpen && !submitting) {
        setConfirmOpen(false);
      } else if (drawerOpen) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [violationModal, confirmOpen, submitting, drawerOpen]);

  // Anti-cheat tab-switch listener calibrated to Page Visibility + 2.5s sustained blur
  // so transient mobile battery/signal notifications or internal taps don't cause false-positive auto-submit
  useEffect(() => {
    let blurGraceTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerViolation = async () => {
      if (isSubmittingRef.current || hasAutoSubmittedRef.current) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 2500) return;
      lastViolationAtRef.current = now;

      try {
        const res = await fetch(`/api/siswa/cbt/${examId}/violation`, {
          method: "POST",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          tabSwitchCount?: number;
          maxTabSwitches?: number;
          autoSubmitted?: boolean;
        };
        if (!data.ok) return;

        const nextCount = data.tabSwitchCount ?? tabSwitchCount + 1;
        setTabSwitchCount(nextCount);

        if (data.autoSubmitted) {
          hasAutoSubmittedRef.current = true;
          try {
            localStorage.removeItem(storageKey);
          } catch {}
          router.refresh();
          return;
        }

        setViolationModal({
          count: nextCount,
          max: data.maxTabSwitches ?? maxTabSwitches,
        });
      } catch {
        // Ignore offline violation reporting errors
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (blurGraceTimer) clearTimeout(blurGraceTimer);
        void triggerViolation();
      }
    };

    const onWindowBlur = () => {
      if (blurGraceTimer) clearTimeout(blurGraceTimer);
      blurGraceTimer = setTimeout(() => {
        if (!document.hasFocus()) {
          void triggerViolation();
        }
      }, 2500);
    };

    const onWindowFocus = () => {
      if (blurGraceTimer) {
        clearTimeout(blurGraceTimer);
        blurGraceTimer = null;
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("focus", onWindowFocus);
    return () => {
      if (blurGraceTimer) clearTimeout(blurGraceTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, [examId, maxTabSwitches, router, storageKey, tabSwitchCount]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  function updateQuestionState(
    questionId: string,
    patch: { answer?: unknown; isDoubtful?: boolean },
  ) {
    const prev = answersRef.current[questionId] ?? {
      answer: null,
      isDoubtful: false,
      updatedAtMs: 0,
    };

    const nextEntry: LocalAnswerEntry = {
      answer:
        Object.prototype.hasOwnProperty.call(patch, "answer")
          ? patch.answer
          : prev.answer,
      isDoubtful:
        patch.isDoubtful !== undefined ? patch.isDoubtful : prev.isDoubtful,
      updatedAtMs: Date.now(),
      dirty: true,
    };

    const nextMap = {
      ...answersRef.current,
      [questionId]: nextEntry,
    };
    answersRef.current = nextMap;
    setAnswers(nextMap);
    writeLocalStorage(nextMap);
    scheduleSave();
  }

  const totalQuestions = questions.length;
  const activeQuestion = questions[currentIndex] ?? questions[0];
  const activeEntry = activeQuestion
    ? answers[activeQuestion.id]
    : undefined;

  const stats = useMemo(() => {
    let answered = 0;
    let doubtful = 0;
    for (const q of questions) {
      const entry = answers[q.id];
      if (entry && isAnswerFilled(entry.answer)) answered++;
      if (entry?.isDoubtful) doubtful++;
    }
    return {
      answered,
      unanswered: Math.max(0, questions.length - answered),
      doubtful,
    };
  }, [answers, questions]);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const formattedTimer = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const isUrgentTimer = remainingSeconds < 180;

  if (!activeQuestion) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Ujian ini belum memiliki butir soal.
      </div>
    );
  }

  const essayText =
    activeQuestion.type === "ESAI"
      ? String(activeEntry?.answer ?? "")
      : "";
  const essayWordCount = essayText.trim()
    ? essayText.trim().split(/\s+/).length
    : 0;

  return (
    <div className=" pb-24">
      {/* Sticky Exam Header */}
      <header className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Question Counter & Title */}
          <div className="flex items-center gap-2.5">
            <span className="inline-flex min-h-11 items-center rounded-xl bg-navy-900 px-3.5 font-display text-sm font-extrabold text-white">
              Soal {currentIndex + 1} / {totalQuestions}
            </span>
            <div className="hidden md:block">
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                {categoryLabel} • {subjectName}
              </p>
              <p className="line-clamp-1 text-sm font-bold text-slate-900">
                {examTitle}
              </p>
            </div>
          </div>

          {/* Right Controls: Timer, Sync, A-/A+, Daftar Soal */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Countdown Timer */}
            <div
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 font-mono text-sm font-extrabold ${
                isUrgentTimer
                  ? "animate-pulse border-red-300 bg-red-50 text-red-700"
                  : "border-slate-200 bg-slate-50 text-slate-900"
              }`}
              title="Sisa Waktu Ujian"
            >
              <Clock
                className={`h-4 w-4 ${isUrgentTimer ? "text-red-600" : "text-navy-900"}`}
              />
              <span>{formattedTimer}</span>
            </div>

            {/* Sync Badge */}
            <div
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                syncStatus === "saved"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : syncStatus === "saving"
                    ? "border-navy-900/15 bg-navy-50 text-navy-900"
                    : "border-amber-300 bg-amber-50 text-amber-800"
              }`}
            >
              {syncStatus === "saved" && (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Tersimpan</span>
                </>
              )}
              {syncStatus === "saving" && (
                <>
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              )}
              {syncStatus === "offline" && (
                <>
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  <span>Offline — Tersimpan di HP</span>
                </>
              )}
            </div>

            {/* Font Size Scaler A- / A+ */}
            <div
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5"
              role="group"
              aria-label="Pengatur ukuran teks soal"
            >
              <button
                type="button"
                disabled={fontLevel === 0}
                onClick={() =>
                  setFontLevel((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : 0))
                }
                className="min-h-11 min-w-11 rounded-lg px-2.5 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                title="Perkecil ukuran teks"
              >
                A-
              </button>
              <button
                type="button"
                disabled={fontLevel === 2}
                onClick={() =>
                  setFontLevel((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : 2))
                }
                className="min-h-11 min-w-11 rounded-lg px-2.5 text-sm font-extrabold text-slate-900 transition hover:bg-slate-100 disabled:opacity-40"
                title="Perbesar ukuran teks"
              >
                A+
              </button>
            </div>

            {/* Daftar Soal Toggle */}
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition ${
                drawerOpen
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              <span>Daftar Soal</span>
            </button>
          </div>
        </div>
      </header>

      {/* Error Notice Banner */}
      {submitError && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800">
          {submitError}
        </div>
      )}

      {/* Collapsible / Modal Question Grid Drawer */}
      {drawerOpen && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Navigasi Daftar Soal
              </h2>
              <p className="text-xs text-slate-500">
                Pilih nomor untuk berpindah cepat ke butir soal yang diinginkan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Tutup daftar soal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Legend */}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded bg-emerald-600" />
              Dijawab ({stats.answered})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded bg-amber-500" />
              Ragu-ragu ({stats.doubtful})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded border border-slate-300 bg-white" />
              Belum ({stats.unanswered})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded border border-slate-300 bg-white ring-2 ring-navy-900" />
              Aktif
            </span>
          </div>

          {/* Numbered Grid */}
          <div className="mt-4 grid grid-cols-5 gap-2.5 sm:grid-cols-8 md:grid-cols-10">
            {questions.map((q, idx) => {
              const entry = answers[q.id];
              const answered = entry ? isAnswerFilled(entry.answer) : false;
              const doubtful = Boolean(entry?.isDoubtful);
              const isActive = idx === currentIndex;

              let colorClass =
                "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50";
              if (doubtful) {
                colorClass =
                  "border border-amber-600 bg-amber-500 text-white hover:bg-amber-600";
              } else if (answered) {
                colorClass =
                  "border border-emerald-700 bg-emerald-600 text-white hover:bg-emerald-700";
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setDrawerOpen(false);
                  }}
                  className={`min-h-11 rounded-xl font-display text-sm font-extrabold transition ${colorClass} ${
                    isActive ? "ring-2 ring-navy-900 ring-offset-2" : ""
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>
                Pindah tab tercatat:{" "}
                <strong>
                  {tabSwitchCount}
                  {maxTabSwitches > 0 ? ` / ${maxTabSwitches}` : ""}
                </strong>
              </span>
              <Link
                href="/siswa/ujian"
                className="font-semibold text-navy-900 underline hover:text-navy-800"
              >
                Keluar Sementara (Timer Tetap Berjalan)
              </Link>
            </div>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setConfirmOpen(true);
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-800"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Kumpulkan Ujian</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Question Card */}
      <article className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-bold text-navy-900">
              {getQuestionTypeLabel(activeQuestion.type)}
            </span>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
              Bobot {activeQuestion.points} Poin
            </span>
            {activeEntry?.isDoubtful && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                <Flag className="h-3 w-3" />
                Ditandai Ragu-ragu
              </span>
            )}
          </div>
        </div>

        {/* Question Prompt */}
        <div
          className={`mt-5 whitespace-pre-line font-medium text-slate-900 ${PROMPT_SIZE_CLASSES[fontLevel]}`}
        >
          {activeQuestion.prompt}
        </div>

        {/* 1. PG (Single Choice Radio Cards) */}
        {activeQuestion.type === "PG" && (
          <div className="mt-6 space-y-3" role="radiogroup">
            {activeQuestion.options.map((opt, optIdx) => {
              const selectedKey =
                typeof activeEntry?.answer === "string"
                  ? activeEntry.answer
                  : "";
              const isSelected = selectedKey === opt.key;
              const displayLetter = String.fromCharCode(65 + optIdx);

              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() =>
                    updateQuestionState(activeQuestion.id, {
                      answer: opt.key,
                    })
                  }
                  className={`flex min-h-12 w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-navy-900 bg-navy-50 text-slate-950 shadow-xs ring-1 ring-navy-900"
                      : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      isSelected
                        ? "bg-navy-900 text-white"
                        : "border border-slate-300 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {isSelected ? <Check className="h-4 w-4" /> : displayLetter}
                  </span>
                  <span className={`flex-1 ${OPTION_SIZE_CLASSES[fontLevel]}`}>
                    {opt.text}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 2. PG_KOMPLEKS (Multi-Select Checkbox Cards) */}
        {activeQuestion.type === "PG_KOMPLEKS" && (
          <div className="mt-6 space-y-3">
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800">
              Pilihan Ganda Kompleks — Anda dapat memilih lebih dari satu
              jawaban benar
            </div>

            {activeQuestion.options.map((opt, optIdx) => {
              const currentArr = Array.isArray(activeEntry?.answer)
                ? (activeEntry.answer as string[])
                : [];
              const isChecked = currentArr.includes(opt.key);
              const displayLetter = String.fromCharCode(65 + optIdx);

              return (
                <button
                  key={opt.key}
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  onClick={() => {
                    const nextArr = isChecked
                      ? currentArr.filter((k) => k !== opt.key)
                      : [...currentArr, opt.key];
                    updateQuestionState(activeQuestion.id, {
                      answer: nextArr,
                    });
                  }}
                  className={`flex min-h-12 w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                    isChecked
                      ? "border-teal-700 bg-teal-50/70 text-slate-950 shadow-xs ring-1 ring-teal-700"
                      : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5">
                    {isChecked ? (
                      <CheckSquare className="h-6 w-6 text-teal-700" />
                    ) : (
                      <Square className="h-6 w-6 text-slate-400" />
                    )}
                    <span className="text-xs font-bold text-slate-500">
                      {displayLetter}.
                    </span>
                  </span>
                  <span className={`flex-1 ${OPTION_SIZE_CLASSES[fontLevel]}`}>
                    {opt.text}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 3. ISIAN_SINGKAT (Single-Line Input) */}
        {activeQuestion.type === "ISIAN_SINGKAT" && (
          <div className="mt-6 space-y-2">
            <label
              htmlFor={`short-input-${activeQuestion.id}`}
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Jawaban Singkat Anda
            </label>
            <input
              id={`short-input-${activeQuestion.id}`}
              type="text"
              value={
                typeof activeEntry?.answer === "string"
                  ? activeEntry.answer
                  : ""
              }
              onChange={(e) =>
                updateQuestionState(activeQuestion.id, {
                  answer: e.target.value,
                })
              }
              placeholder="Ketik jawaban singkat dengan tepat..."
              className={`min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 font-medium text-slate-900 focus:border-navy-900 focus:ring-1 focus:ring-navy-900 focus:outline-none ${OPTION_SIZE_CLASSES[fontLevel]}`}
            />
            <p className="text-xs text-slate-500">
              Huruf besar/kecil tidak memengaruhi penilaian otomatis.
            </p>
          </div>
        )}

        {/* 4. ESAI (Multi-Line Textarea + Word/Character Counter) */}
        {activeQuestion.type === "ESAI" && (
          <div className="mt-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={`essay-input-${activeQuestion.id}`}
                className="text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                Jawaban Uraian / Esai
              </label>
              <span className="text-xs font-semibold text-teal-700">
                {essayWordCount} kata • {essayText.length} karakter
              </span>
            </div>
            <textarea
              id={`essay-input-${activeQuestion.id}`}
              rows={7}
              value={essayText}
              onChange={(e) =>
                updateQuestionState(activeQuestion.id, {
                  answer: e.target.value,
                })
              }
              placeholder="Tuliskan penjelasan atau uraian jawaban Anda secara lengkap di sini..."
              className={`w-full rounded-2xl border border-slate-300 bg-white p-4 text-slate-900 focus:border-navy-900 focus:ring-1 focus:ring-navy-900 focus:outline-none ${OPTION_SIZE_CLASSES[fontLevel]}`}
            />
          </div>
        )}
      </article>

      {/* Sticky Bottom Navigation Footer */}
      <footer className="fixed right-0 bottom-0 left-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
          {/* Previous Button */}
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Sebelumnya</span>
          </button>

          {/* Ragu-ragu Toggle */}
          <button
            type="button"
            onClick={() =>
              updateQuestionState(activeQuestion.id, {
                isDoubtful: !activeEntry?.isDoubtful,
              })
            }
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition sm:px-5 sm:text-sm ${
              activeEntry?.isDoubtful
                ? "border-amber-600 bg-amber-600 text-white shadow-xs"
                : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <Flag className="h-4 w-4" />
            <span>Ragu-ragu</span>
          </button>

          {/* Next or Submit Button */}
          {currentIndex < totalQuestions - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1))
              }
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-navy-800 sm:px-5 sm:text-sm"
            >
              <span>Selanjutnya</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800 sm:px-5 sm:text-sm"
            >
              <Send className="h-4 w-4" />
              <span>Kumpulkan Ujian</span>
            </button>
          )}
        </div>
      </footer>

      {/* Anti-Cheat Tab-Switch Warning Modal */}
      {violationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-300 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-700">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100">
                <ShieldAlert className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-600">
                  Pengawasan Ruang Ujian
                </p>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  Peringatan Pindah Tab: {violationModal.count}
                  {violationModal.max > 0 ? ` / ${violationModal.max}` : ""}
                </h3>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-700">
              Sistem mendeteksi Anda berpindah aplikasi, membuka tab lain, atau
              meninggalkan layar ujian.
              {violationModal.max > 0 ? (
                <>
                  {" "}
                  Apabila mencapai batas{" "}
                  <strong>{violationModal.max} kali</strong>, ujian Anda akan{" "}
                  <strong>dikumpulkan secara otomatis</strong> oleh sistem.
                </>
              ) : (
                " Aktivitas ini tercatat dalam log pengawasan Tutor."
              )}
            </p>

            <button
              type="button"
              onClick={() => setViolationModal(null)}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-navy-900 px-4 text-sm font-bold text-white hover:bg-navy-800"
            >
              Saya Mengerti, Kembali ke Soal
            </button>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              Konfirmasi Kumpulkan Ujian
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Periksa kembali ringkasan pengerjaan Anda sebelum mengakhiri sesi
              ujian ini.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="font-display text-xl font-extrabold text-emerald-800">
                  {stats.answered}
                </p>
                <p className="text-[11px] font-bold text-emerald-700">
                  Dijawab
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-display text-xl font-extrabold text-slate-800">
                  {stats.unanswered}
                </p>
                <p className="text-[11px] font-bold text-slate-600">
                  Belum Dijawab
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="font-display text-xl font-extrabold text-amber-800">
                  {stats.doubtful}
                </p>
                <p className="text-[11px] font-bold text-amber-700">
                  Ragu-ragu
                </p>
              </div>
            </div>

            {(stats.unanswered > 0 || stats.doubtful > 0) && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  {stats.unanswered > 0 && (
                    <p>
                      Masih ada <strong>{stats.unanswered} soal</strong> yang
                      belum dijawab.
                    </p>
                  )}
                  {stats.doubtful > 0 && (
                    <p>
                      Terdapat <strong>{stats.doubtful} soal</strong> yang masih
                      ditandai <em>Ragu-ragu</em>.
                    </p>
                  )}
                </div>
              </div>
            )}

            {submitError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {submitError}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit(false)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mengumpulkan...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Ya, Kumpulkan Ujian</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
