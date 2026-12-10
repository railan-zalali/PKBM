"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  FileQuestion,
  KeyRound,
  Layers,
  MonitorCheck,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ChoiceOption, QuestionType } from "@/lib/cbt";

export interface TutorSubjectOption {
  id: string;
  code: string;
  name: string;
  phase: string;
}

export interface TutorTeachingClassOption {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  classroomName: string;
  studentCount: number;
}

export interface TutorQuestionItem {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  type: QuestionType;
  difficulty: "MUDAH" | "SEDANG" | "SULIT";
  prompt: string;
  options: ChoiceOption[];
  correctAnswer: string | string[];
  points: number;
  explanation: string | null;
  usedInExamCount: number;
}

export interface TutorExamEssayQuestion {
  id: string;
  orderIndex: number;
  prompt: string;
  points: number;
  rubric: string;
}

export interface TutorAttemptAnswerItem {
  questionId: string;
  questionType: string;
  answerText: string;
  isDoubtful: boolean;
  isCorrect: boolean | null;
  earnedPoints: number | null;
  tutorFeedback: string | null;
}

export interface TutorExamAttemptItem {
  id: string;
  studentName: string;
  studentNisn: string;
  status: "IN_PROGRESS" | "SUBMITTED" | "GRADED" | string;
  startedAtIso: string;
  submittedAtIso: string | null;
  extraMinutes: number;
  tabSwitchCount: number;
  violationTimestamps: string[];
  autoScore: number;
  manualScore: number;
  maxTotalPoints: number;
  finalScore: number | null;
  answers: TutorAttemptAnswerItem[];
}

export interface TutorExamItem {
  id: string;
  teachingAssignmentId: string;
  subjectId: string;
  subjectName: string;
  classroomName: string;
  studentCount: number;
  category: "KUIS_MODUL" | "PTS" | "PAS" | "TRYOUT_UPK" | string;
  title: string;
  description: string;
  durationMinutes: number;
  startAtIso: string;
  endAtIso: string;
  accessToken: string | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  maxTabSwitches: number;
  showScore: boolean;
  isPublished: boolean;
  questionIds: string[];
  totalPoints: number;
  essayQuestions: TutorExamEssayQuestion[];
  attempts: TutorExamAttemptItem[];
}

type ActiveTab = "bank" | "exams" | "monitoring";

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  PG: "Pilihan Ganda (1 Kunci)",
  PG_KOMPLEKS: "PG Kompleks (Multi-Jawaban AKM)",
  ISIAN_SINGKAT: "Isian Singkat",
  ESAI: "Uraian / Esai",
};

const QUESTION_TYPE_SHORT: Record<QuestionType, string> = {
  PG: "PG",
  PG_KOMPLEKS: "PG Kompleks",
  ISIAN_SINGKAT: "Isian Singkat",
  ESAI: "Esai",
};

const EXAM_CATEGORY_LABELS: Record<string, string> = {
  KUIS_MODUL: "Kuis Modul",
  PTS: "PTS (Tengah Semester)",
  PAS: "PAS (Akhir Semester)",
  TRYOUT_UPK: "Tryout / Simulasi UPK",
};

const DEFAULT_OPTIONS: ChoiceOption[] = [
  { key: "A", text: "" },
  { key: "B", text: "" },
  { key: "C", text: "" },
  { key: "D", text: "" },
];

function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultStartLocal(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  return isoToLocalInput(d.toISOString());
}

function defaultEndLocal(): string {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  d.setHours(23, 59, 0, 0);
  return isoToLocalInput(d.toISOString());
}

function formatDateTimeId(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function generateExamToken(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function TutorCbtManager({
  subjects,
  teachingClasses,
  questions,
  exams,
  initialTab,
  initialExamId,
}: {
  subjects: TutorSubjectOption[];
  teachingClasses: TutorTeachingClassOption[];
  questions: TutorQuestionItem[];
  exams: TutorExamItem[];
  initialTab?: string;
  initialExamId?: string;
}) {
  const router = useRouter();

  const pendingEssayTotal = useMemo(
    () =>
      exams.reduce(
        (sum, ex) =>
          sum + ex.attempts.filter((a) => a.status === "SUBMITTED").length,
        0,
      ),
    [exams],
  );

  const resolvedInitialTab: ActiveTab =
    initialTab === "exams" || initialTab === "monitoring" || initialTab === "bank"
      ? initialTab
      : initialExamId
        ? "monitoring"
        : pendingEssayTotal > 0
          ? "monitoring"
          : "bank";

  const [activeTab, setActiveTab] = useState<ActiveTab>(resolvedInitialTab);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // =========================================================================
  // TAB 1: BANK SOAL AKM STATE
  // =========================================================================
  const [filterSubjectId, setFilterSubjectId] = useState<string>("ALL");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [filterDifficulty, setFilterDifficulty] = useState<string>("ALL");

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null,
  );
  const [qSubjectId, setQSubjectId] = useState<string>(subjects[0]?.id ?? "");
  const [qType, setQType] = useState<QuestionType>("PG");
  const [qDifficulty, setQDifficulty] = useState<"MUDAH" | "SEDANG" | "SULIT">(
    "SEDANG",
  );
  const [qPoints, setQPoints] = useState<number>(10);
  const [qPrompt, setQPrompt] = useState<string>("");
  const [qOptions, setQOptions] = useState<ChoiceOption[]>(DEFAULT_OPTIONS);
  const [qSingleKey, setQSingleKey] = useState<string>("A");
  const [qMultiKeys, setQMultiKeys] = useState<string[]>(["A", "C"]);
  const [qShortAnswer, setQShortAnswer] = useState<string>("");
  const [qEssayRubric, setQEssayRubric] = useState<string>("");
  const [qExplanation, setQExplanation] = useState<string>("");

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (filterSubjectId !== "ALL" && q.subjectId !== filterSubjectId)
        return false;
      if (filterType !== "ALL" && q.type !== filterType) return false;
      if (filterDifficulty !== "ALL" && q.difficulty !== filterDifficulty)
        return false;
      return true;
    });
  }, [questions, filterSubjectId, filterType, filterDifficulty]);

  function resetQuestionForm() {
    setEditingQuestionId(null);
    setQType("PG");
    setQDifficulty("SEDANG");
    setQPoints(10);
    setQPrompt("");
    setQOptions(DEFAULT_OPTIONS.map((o) => ({ ...o })));
    setQSingleKey("A");
    setQMultiKeys(["A", "C"]);
    setQShortAnswer("");
    setQEssayRubric("");
    setQExplanation("");
  }

  function startEditQuestion(q: TutorQuestionItem) {
    setEditingQuestionId(q.id);
    setQSubjectId(q.subjectId);
    setQType(q.type);
    setQDifficulty(q.difficulty);
    setQPoints(q.points);
    setQPrompt(q.prompt);
    setQExplanation(q.explanation ?? "");

    if (q.type === "PG" || q.type === "PG_KOMPLEKS") {
      const opts =
        q.options.length >= 2
          ? q.options.map((o) => ({ ...o }))
          : DEFAULT_OPTIONS.map((o) => ({ ...o }));
      setQOptions(opts);
      if (q.type === "PG") {
        setQSingleKey(
          typeof q.correctAnswer === "string" && q.correctAnswer
            ? q.correctAnswer
            : opts[0]?.key ?? "A",
        );
      } else {
        setQMultiKeys(
          Array.isArray(q.correctAnswer)
            ? q.correctAnswer
            : typeof q.correctAnswer === "string" && q.correctAnswer
              ? [q.correctAnswer]
              : ["A"],
        );
      }
    } else if (q.type === "ISIAN_SINGKAT") {
      setQShortAnswer(
        typeof q.correctAnswer === "string" ? q.correctAnswer : "",
      );
    } else {
      setQEssayRubric(
        typeof q.correctAnswer === "string" ? q.correctAnswer : "",
      );
    }

    setNotice(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function toggleMultiKey(key: string) {
    setQMultiKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);

    let correctAnswer: string | string[];
    let optionsPayload: ChoiceOption[] | undefined;

    if (qType === "PG") {
      optionsPayload = qOptions;
      correctAnswer = qSingleKey;
    } else if (qType === "PG_KOMPLEKS") {
      optionsPayload = qOptions;
      correctAnswer = qMultiKeys;
    } else if (qType === "ISIAN_SINGKAT") {
      correctAnswer = qShortAnswer;
    } else {
      correctAnswer = qEssayRubric;
    }

    setBusy(true);
    try {
      const url = editingQuestionId
        ? `/api/tutor/cbt/questions/${editingQuestionId}`
        : "/api/tutor/cbt/questions";
      const method = editingQuestionId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingQuestionId ? {} : { subjectId: qSubjectId }),
          type: qType,
          difficulty: qDifficulty,
          prompt: qPrompt,
          options: optionsPayload,
          correctAnswer,
          points: Number(qPoints),
          explanation: qExplanation || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal menyimpan butir soal.",
        });
        return;
      }

      setNotice({
        type: "ok",
        text: editingQuestionId
          ? "Butir soal berhasil diperbarui."
          : "Butir soal baru berhasil ditambahkan ke Bank Soal AKM.",
      });
      resetQuestionForm();
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Terjadi gangguan jaringan." });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteQuestion(q: TutorQuestionItem) {
    const warn =
      q.usedInExamCount > 0
        ? `Soal ini terhubung pada ${q.usedInExamCount} jadwal ujian. Yakin ingin menghapusnya secara permanen?`
        : "Hapus butir soal ini dari Bank Soal?";
    if (!window.confirm(warn)) return;

    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/cbt/questions/${q.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal menghapus butir soal.",
        });
        return;
      }
      if (editingQuestionId === q.id) resetQuestionForm();
      setNotice({ type: "ok", text: "Butir soal berhasil dihapus." });
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  // =========================================================================
  // TAB 2: JADWAL & PENGATURAN UJIAN CBT STATE
  // =========================================================================
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [exTaId, setExTaId] = useState<string>(teachingClasses[0]?.id ?? "");
  const [exCategory, setExCategory] = useState<
    "KUIS_MODUL" | "PTS" | "PAS" | "TRYOUT_UPK"
  >("KUIS_MODUL");
  const [exTitle, setExTitle] = useState<string>("");
  const [exDescription, setExDescription] = useState<string>(
    "Kerjakan dengan jujur dan teliti. Pastikan koneksi stabil sebelum menekan tombol Kumpulkan.",
  );
  const [exDuration, setExDuration] = useState<number>(60);
  const [exStartAt, setExStartAt] = useState<string>(defaultStartLocal);
  const [exEndAt, setExEndAt] = useState<string>(defaultEndLocal);
  const [exAccessToken, setExAccessToken] = useState<string>("");
  const [exShuffleQuestions, setExShuffleQuestions] = useState<boolean>(true);
  const [exShuffleOptions, setExShuffleOptions] = useState<boolean>(true);
  const [exMaxTabSwitches, setExMaxTabSwitches] = useState<number>(3);
  const [exShowScore, setExShowScore] = useState<boolean>(true);
  const [exIsPublished, setExIsPublished] = useState<boolean>(true);
  const [exQuestionIds, setExQuestionIds] = useState<string[]>([]);

  const selectedTeachingClass = useMemo(
    () =>
      teachingClasses.find((tc) => tc.id === exTaId) ??
      teachingClasses[0] ??
      null,
    [teachingClasses, exTaId],
  );

  const availableSubjectQuestions = useMemo(() => {
    if (!selectedTeachingClass) return [];
    return questions.filter(
      (q) => q.subjectId === selectedTeachingClass.subjectId,
    );
  }, [questions, selectedTeachingClass]);

  const selectedQuestionsTotalPoints = useMemo(() => {
    const selectedSet = new Set(exQuestionIds);
    return availableSubjectQuestions
      .filter((q) => selectedSet.has(q.id))
      .reduce((acc, q) => acc + q.points, 0);
  }, [availableSubjectQuestions, exQuestionIds]);

  function resetExamForm() {
    setEditingExamId(null);
    setExCategory("KUIS_MODUL");
    setExTitle("");
    setExDescription(
      "Kerjakan dengan jujur dan teliti. Pastikan koneksi stabil sebelum menekan tombol Kumpulkan.",
    );
    setExDuration(60);
    setExStartAt(defaultStartLocal());
    setExEndAt(defaultEndLocal());
    setExAccessToken("");
    setExShuffleQuestions(true);
    setExShuffleOptions(true);
    setExMaxTabSwitches(3);
    setExShowScore(true);
    setExIsPublished(true);
    setExQuestionIds([]);
  }

  function startEditExam(exam: TutorExamItem) {
    setEditingExamId(exam.id);
    setExTaId(exam.teachingAssignmentId);
    setExCategory(
      (exam.category as "KUIS_MODUL" | "PTS" | "PAS" | "TRYOUT_UPK") ||
        "KUIS_MODUL",
    );
    setExTitle(exam.title);
    setExDescription(exam.description);
    setExDuration(exam.durationMinutes);
    setExStartAt(isoToLocalInput(exam.startAtIso));
    setExEndAt(isoToLocalInput(exam.endAtIso));
    setExAccessToken(exam.accessToken ?? "");
    setExShuffleQuestions(exam.shuffleQuestions);
    setExShuffleOptions(exam.shuffleOptions);
    setExMaxTabSwitches(exam.maxTabSwitches);
    setExShowScore(exam.showScore);
    setExIsPublished(exam.isPublished);
    setExQuestionIds([...exam.questionIds]);
    setNotice(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleChangeExamClass(nextTaId: string) {
    setExTaId(nextTaId);
    if (!editingExamId) {
      setExQuestionIds([]);
    }
  }

  function toggleExamQuestion(qId: string) {
    setExQuestionIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId],
    );
  }

  async function handleSaveExam(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);

    const validSelectedIds = exQuestionIds.filter((id) =>
      availableSubjectQuestions.some((q) => q.id === id),
    );
    if (validSelectedIds.length === 0) {
      setNotice({
        type: "err",
        text: "Pilih minimal 1 butir soal dari Bank Soal mata pelajaran ini.",
      });
      return;
    }

    const startDate = new Date(exStartAt);
    const endDate = new Date(exEndAt);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setNotice({
        type: "err",
        text: "Waktu buka dan waktu tutup ujian wajib diisi dengan benar.",
      });
      return;
    }

    setBusy(true);
    try {
      const url = editingExamId
        ? `/api/tutor/cbt/exams/${editingExamId}`
        : "/api/tutor/cbt/exams";
      const method = editingExamId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingExamId ? {} : { teachingAssignmentId: exTaId }),
          category: exCategory,
          title: exTitle,
          description: exDescription,
          durationMinutes: Number(exDuration),
          startAt: startDate.toISOString(),
          endAt: endDate.toISOString(),
          accessToken: exAccessToken.trim().toUpperCase() || null,
          shuffleQuestions: exShuffleQuestions,
          shuffleOptions: exShuffleOptions,
          maxTabSwitches: Number(exMaxTabSwitches),
          showScore: exShowScore,
          isPublished: exIsPublished,
          questionIds: validSelectedIds,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal menyimpan jadwal ujian CBT.",
        });
        return;
      }

      setNotice({
        type: "ok",
        text: editingExamId
          ? "Pengaturan & butir soal ujian CBT berhasil diperbarui."
          : "Jadwal ruang ujian CBT baru berhasil diterbitkan.",
      });
      resetExamForm();
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Terjadi gangguan jaringan." });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleExamPublish(exam: TutorExamItem) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/cbt/exams/${exam.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !exam.isPublished }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal mengubah status publikasi ujian.",
        });
        return;
      }
      setNotice({
        type: "ok",
        text: !exam.isPublished
          ? `Ujian "${exam.title}" diterbitkan ke Portal Warga Belajar.`
          : `Ujian "${exam.title}" disimpan sebagai Draf.`,
      });
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteExam(exam: TutorExamItem) {
    const msg =
      exam.attempts.length > 0
        ? `Ujian "${exam.title}" sudah memiliki ${exam.attempts.length} data pengerjaan Warga Belajar. Menghapus ujian akan menghapus seluruh hasil pengerjaan. Lanjutkan?`
        : `Hapus jadwal ujian "${exam.title}"?`;
    if (!window.confirm(msg)) return;

    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/cbt/exams/${exam.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal menghapus jadwal ujian.",
        });
        return;
      }
      if (editingExamId === exam.id) resetExamForm();
      setNotice({ type: "ok", text: "Jadwal ujian CBT berhasil dihapus." });
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  // =========================================================================
  // TAB 3: MONITORING LIVE & KOREKSI ESAI STATE
  // =========================================================================
  const defaultMonitorExamId =
    (initialExamId && exams.some((e) => e.id === initialExamId)
      ? initialExamId
      : null) ??
    exams.find((e) => e.attempts.some((a) => a.status === "SUBMITTED"))?.id ??
    exams[0]?.id ??
    "";

  const [monitorExamId, setMonitorExamId] =
    useState<string>(defaultMonitorExamId);
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(
    null,
  );
  // Local essay grade drafts keyed by `${attemptId}:${questionId}`
  const [essayDrafts, setEssayDrafts] = useState<
    Record<string, { earnedPoints: string; tutorFeedback: string }>
  >({});

  const monitoredExam = useMemo(
    () =>
      exams.find((e) => e.id === monitorExamId) ?? exams[0] ?? null,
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
        data.totals?.finalScore !== null && data.totals?.finalScore !== undefined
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

  return (
    <div className="space-y-5">
      {/* Notification Alert */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === "ok"
              ? "border-teal-200 bg-teal-50 text-teal-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="min-h-10 px-2 text-xs font-bold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab("bank")}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            activeTab === "bank"
              ? "bg-navy-900 text-white shadow-xs"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <FileQuestion className="h-4 w-4 shrink-0" />
          <span>Bank Soal AKM</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
              activeTab === "bank"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {questions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("exams")}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            activeTab === "exams"
              ? "bg-navy-900 text-white shadow-xs"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <CalendarClock className="h-4 w-4 shrink-0" />
          <span>Jadwal & Ruang CBT</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
              activeTab === "exams"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {exams.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("monitoring")}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            activeTab === "monitoring"
              ? "bg-navy-900 text-white shadow-xs"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <MonitorCheck className="h-4 w-4 shrink-0" />
          <span>Monitoring & Koreksi Esai</span>
          {pendingEssayTotal > 0 && (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-extrabold text-white">
              {pendingEssayTotal} Esai
            </span>
          )}
        </button>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: BANK SOAL AKM (4 TIPE)                                       */}
      {/* =================================================================== */}
      {activeTab === "bank" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Question Form */}
          <div className="xl:col-span-5">
            <form
              onSubmit={handleSaveQuestion}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                    <Sparkles className="h-3.5 w-3.5" />
                    Standar AKM & UPK Kesetaraan
                  </span>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                    {editingQuestionId
                      ? "Edit Butir Soal AKM"
                      : "Tambah Butir Soal Baru"}
                  </h2>
                </div>
                {editingQuestionId && (
                  <button
                    type="button"
                    onClick={resetQuestionForm}
                    className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Mata Pelajaran Ampuan
                </label>
                <select
                  value={qSubjectId}
                  disabled={Boolean(editingQuestionId)}
                  onChange={(e) => setQSubjectId(e.target.value)}
                  required
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 disabled:bg-slate-100"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.code} • Fase {sub.phase})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Tipe Soal AKM
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    ["PG", "PG_KOMPLEKS", "ISIAN_SINGKAT", "ESAI"] as const
                  ).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setQType(t)}
                      className={`min-h-10 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                        qType === t
                          ? "border-navy-800 bg-navy-50 text-navy-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {QUESTION_TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Tingkat Kesulitan
                  </label>
                  <select
                    value={qDifficulty}
                    onChange={(e) =>
                      setQDifficulty(
                        e.target.value as "MUDAH" | "SEDANG" | "SULIT",
                      )
                    }
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
                  >
                    <option value="MUDAH">Mudah</option>
                    <option value="SEDANG">Sedang</option>
                    <option value="SULIT">Sulit (HOTS)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Bobot Poin (1–100)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={qPoints}
                    onChange={(e) => setQPoints(Number(e.target.value))}
                    required
                    className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Stimulus & Pertanyaan Soal
                </label>
                <textarea
                  rows={4}
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  required
                  minLength={5}
                  placeholder="Tuliskan wacana stimulus AKM atau pertanyaan soal secara jelas..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-navy-800 focus:outline-none"
                />
              </div>

              {/* Dynamic Options / Answer Key Section */}
              {(qType === "PG" || qType === "PG_KOMPLEKS") && (
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-800">
                      {qType === "PG"
                        ? "Opsi Jawaban & Pilih 1 Kunci Benar"
                        : "Opsi Jawaban & Centang Semua Kunci Benar"}
                    </p>
                    {qOptions.length < 5 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQOptions((prev) => [
                            ...prev,
                            {
                              key: String.fromCharCode(65 + prev.length),
                              text: "",
                            },
                          ])
                        }
                        className="min-h-10 text-xs font-bold text-navy-800 hover:underline"
                      >
                        + Opsi {String.fromCharCode(65 + qOptions.length)}
                      </button>
                    )}
                  </div>

                  {qOptions.map((opt, idx) => {
                    const isChecked =
                      qType === "PG"
                        ? qSingleKey === opt.key
                        : qMultiKeys.includes(opt.key);
                    return (
                      <div key={opt.key} className="flex items-center gap-2">
                        <label
                          title="Tandai sebagai kunci jawaban benar"
                          className={`flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-extrabold transition ${
                            isChecked
                              ? "border-teal-700 bg-teal-700 text-white"
                              : "border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          <input
                            type={qType === "PG" ? "radio" : "checkbox"}
                            name="correctOptionKey"
                            checked={isChecked}
                            onChange={() => {
                              if (qType === "PG") setQSingleKey(opt.key);
                              else toggleMultiKey(opt.key);
                            }}
                            className="sr-only"
                          />
                          <span>{opt.key}</span>
                        </label>
                        <input
                          type="text"
                          value={opt.text}
                          required
                          onChange={(e) => {
                            const val = e.target.value;
                            setQOptions((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, text: val } : item,
                              ),
                            );
                          }}
                          placeholder={`Teks jawaban opsi ${opt.key}...`}
                          className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                        />
                        {qOptions.length > 2 && idx === qOptions.length - 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const removedKey = opt.key;
                              setQOptions((prev) => prev.slice(0, -1));
                              if (qSingleKey === removedKey) setQSingleKey("A");
                              setQMultiKeys((prev) =>
                                prev.filter((k) => k !== removedKey),
                              );
                            }}
                            className="min-h-11 rounded-xl px-2 text-slate-400 hover:text-rose-600"
                            title="Hapus opsi terakhir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <p className="text-[11px] text-slate-500">
                    Klik huruf opsi di sebelah kiri untuk menandai kunci jawaban
                    benar (hijau).
                  </p>
                </div>
              )}

              {qType === "ISIAN_SINGKAT" && (
                <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/60 p-3.5">
                  <label className="block text-xs font-bold text-teal-900">
                    Variasi Kunci Jawaban Diterima (pisahkan dengan tanda{" "}
                    <code className="rounded bg-white px-1 py-0.5 font-mono">
                      |
                    </code>
                    )
                  </label>
                  <input
                    type="text"
                    value={qShortAnswer}
                    onChange={(e) => setQShortAnswer(e.target.value)}
                    required
                    placeholder="Contoh: cv|curriculum vitae|daftar riwayat hidup"
                    className="min-h-11 w-full rounded-xl border border-teal-300 bg-white px-3 text-sm text-slate-900"
                  />
                  <p className="text-[11px] text-teal-800">
                    Sistem CBT menilai otomatis tanpa membedakan huruf besar/kecil
                    maupun tanda baca akhir.
                  </p>
                </div>
              )}

              {qType === "ESAI" && (
                <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <label className="block text-xs font-bold text-amber-900">
                    Rubrik Penilaian / Pedoman Skor Esai
                  </label>
                  <textarea
                    rows={3}
                    value={qEssayRubric}
                    onChange={(e) => setQEssayRubric(e.target.value)}
                    required
                    placeholder="Tuliskan poin-poin kunci yang harus ada pada jawaban Warga Belajar sebagai acuan koreksi..."
                    className="w-full rounded-xl border border-amber-300 bg-white p-3 text-sm text-slate-900"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Pembahasan / Penjelasan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Penjelasan konsep untuk bahan evaluasi..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={busy || subjects.length === 0}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-navy-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {busy
                    ? "Menyimpan..."
                    : editingQuestionId
                      ? "Simpan Perubahan Soal"
                      : "Simpan ke Bank Soal"}
                </span>
              </button>
            </form>
          </div>

          {/* Question Bank List */}
          <div className="space-y-4 xl:col-span-7">
            <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Filter Mapel
                </label>
                <select
                  value={filterSubjectId}
                  onChange={(e) => setFilterSubjectId(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
                >
                  <option value="ALL">Semua Mapel ({questions.length})</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Tipe AKM
                </label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
                >
                  <option value="ALL">Semua Tipe (4 Tipe)</option>
                  <option value="PG">Pilihan Ganda</option>
                  <option value="PG_KOMPLEKS">PG Kompleks</option>
                  <option value="ISIAN_SINGKAT">Isian Singkat</option>
                  <option value="ESAI">Uraian / Esai</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Kesulitan
                </label>
                <select
                  value={filterDifficulty}
                  onChange={(e) => setFilterDifficulty(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
                >
                  <option value="ALL">Semua Tingkat</option>
                  <option value="MUDAH">Mudah</option>
                  <option value="SEDANG">Sedang</option>
                  <option value="SULIT">Sulit (HOTS)</option>
                </select>
              </div>
            </div>

            {filteredQuestions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <FileQuestion className="mx-auto h-9 w-9 text-slate-400" />
                <p className="mt-2 text-sm font-bold text-slate-800">
                  Belum ada butir soal pada filter ini
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Gunakan formulir di samping untuk menambahkan soal Pilihan
                  Ganda, PG Kompleks, Isian Singkat, atau Esai.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredQuestions.map((q, index) => {
                  const correctSet = new Set(
                    Array.isArray(q.correctAnswer)
                      ? q.correctAnswer.map((k) => String(k).toUpperCase())
                      : [String(q.correctAnswer).toUpperCase()],
                  );

                  return (
                    <div
                      key={q.id}
                      className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                        editingQuestionId === q.id
                          ? "border-navy-800 ring-2 ring-navy-800/15"
                          : "border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg bg-navy-50 px-2.5 py-1 text-xs font-extrabold text-navy-900">
                            #{index + 1} • {QUESTION_TYPE_SHORT[q.type]}
                          </span>
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                            {q.subjectName}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                              q.difficulty === "SULIT"
                                ? "bg-rose-50 text-rose-700"
                                : q.difficulty === "MUDAH"
                                  ? "bg-teal-50 text-teal-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {q.difficulty}
                          </span>
                          <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-700">
                            {q.points} Poin
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditQuestion(q)}
                            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteQuestion(q)}
                            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-rose-200 px-3 text-xs font-bold text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>

                      <p className="mt-3 whitespace-pre-line text-sm font-medium text-slate-900">
                        {q.prompt}
                      </p>

                      {(q.type === "PG" || q.type === "PG_KOMPLEKS") &&
                        q.options.length > 0 && (
                          <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {q.options.map((opt) => {
                              const isRight = correctSet.has(
                                opt.key.toUpperCase(),
                              );
                              return (
                                <div
                                  key={opt.key}
                                  className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                                    isRight
                                      ? "border-teal-300 bg-teal-50 font-bold text-teal-900"
                                      : "border-slate-200 bg-slate-50 text-slate-700"
                                  }`}
                                >
                                  <span className="font-extrabold">
                                    {opt.key}.
                                  </span>
                                  <span className="flex-1">{opt.text}</span>
                                  {isRight && (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                      {q.type === "ISIAN_SINGKAT" && (
                        <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900">
                          <span className="font-bold">Kunci Diterima: </span>
                          {String(q.correctAnswer)
                            .split("|")
                            .map((v) => v.trim())
                            .filter(Boolean)
                            .map((variant) => (
                              <span
                                key={variant}
                                className="mr-1.5 inline-block rounded-md bg-white px-2 py-0.5 font-mono font-semibold text-teal-800 shadow-2xs"
                              >
                                {variant}
                              </span>
                            ))}
                        </div>
                      )}

                      {q.type === "ESAI" && (
                        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                          <span className="font-bold">Rubrik Esai: </span>
                          <span>{String(q.correctAnswer)}</span>
                        </div>
                      )}

                      {q.explanation && (
                        <p className="mt-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">
                            Pembahasan:
                          </span>{" "}
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: JADWAL & PENGATURAN UJIAN CBT                                */}
      {/* =================================================================== */}
      {activeTab === "exams" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Create / Edit Exam Form */}
          <div className="xl:col-span-6">
            <form
              onSubmit={handleSaveExam}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                    <Layers className="h-3.5 w-3.5" />
                    Konfigurasi Ruang Ujian CBT
                  </span>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                    {editingExamId
                      ? "Edit Jadwal & Soal Ujian"
                      : "Buat Jadwal Ujian CBT Baru"}
                  </h2>
                </div>
                {editingExamId && (
                  <button
                    type="button"
                    onClick={resetExamForm}
                    className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Rombel & Mata Pelajaran
                  </label>
                  <select
                    value={exTaId}
                    disabled={Boolean(editingExamId)}
                    onChange={(e) => handleChangeExamClass(e.target.value)}
                    required
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 disabled:bg-slate-100"
                  >
                    {teachingClasses.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.subjectName} — {tc.classroomName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kategori Evaluasi
                  </label>
                  <select
                    value={exCategory}
                    onChange={(e) =>
                      setExCategory(
                        e.target.value as
                          | "KUIS_MODUL"
                          | "PTS"
                          | "PAS"
                          | "TRYOUT_UPK",
                      )
                    }
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
                  >
                    <option value="KUIS_MODUL">Kuis Akhir Modul</option>
                    <option value="PTS">PTS (Tengah Semester)</option>
                    <option value="PAS">PAS (Akhir Semester)</option>
                    <option value="TRYOUT_UPK">Tryout / Simulasi UPK</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Judul Ujian CBT
                </label>
                <input
                  type="text"
                  value={exTitle}
                  onChange={(e) => setExTitle(e.target.value)}
                  required
                  minLength={3}
                  placeholder="Contoh: Tryout UPK Literasi & Komunikasi Paket C"
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Petunjuk Pengerjaan & Tata Tertib
                </label>
                <textarea
                  rows={2}
                  value={exDescription}
                  onChange={(e) => setExDescription(e.target.value)}
                  required
                  minLength={3}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Durasi (Menit)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={exDuration}
                    onChange={(e) => setExDuration(Number(e.target.value))}
                    required
                    className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Waktu Buka Ruang
                  </label>
                  <input
                    type="datetime-local"
                    value={exStartAt}
                    onChange={(e) => setExStartAt(e.target.value)}
                    required
                    className="min-h-11 w-full rounded-xl border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Waktu Tutup Ruang
                  </label>
                  <input
                    type="datetime-local"
                    value={exEndAt}
                    onChange={(e) => setExEndAt(e.target.value)}
                    required
                    className="min-h-11 w-full rounded-xl border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>

              {/* Token & Anti-cheat settings */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Token Ruang Ujian (Opsional)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={exAccessToken}
                        onChange={(e) =>
                          setExAccessToken(e.target.value.toUpperCase())
                        }
                        maxLength={12}
                        placeholder="Kosong = Tanpa Token"
                        className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-bold uppercase text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setExAccessToken(generateExamToken())}
                        className="min-h-10 rounded-xl border border-navy-200 bg-navy-50 px-2.5 text-xs font-bold text-navy-900 hover:bg-navy-100"
                      >
                        Acak
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Batas Pindah Tab (Anti-Curang)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={exMaxTabSwitches}
                      onChange={(e) =>
                        setExMaxTabSwitches(Number(e.target.value))
                      }
                      className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                    />
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Auto-submit saat batas terlampaui (0 = hanya catat log).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={exShuffleQuestions}
                      onChange={(e) => setExShuffleQuestions(e.target.checked)}
                      className="h-4 w-4 accent-navy-900"
                    />
                    <span>Acak Urutan Soal per Siswa</span>
                  </label>

                  <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={exShuffleOptions}
                      onChange={(e) => setExShuffleOptions(e.target.checked)}
                      className="h-4 w-4 accent-navy-900"
                    />
                    <span>Acak Opsi Pilihan Ganda</span>
                  </label>

                  <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={exShowScore}
                      onChange={(e) => setExShowScore(e.target.checked)}
                      className="h-4 w-4 accent-navy-900"
                    />
                    <span>Tampilkan Nilai Setelah Selesai</span>
                  </label>

                  <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={exIsPublished}
                      onChange={(e) => setExIsPublished(e.target.checked)}
                      className="h-4 w-4 accent-navy-900"
                    />
                    <span>Terbitkan ke Portal Siswa</span>
                  </label>
                </div>
              </div>

              {/* Question Picker */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">
                      Pilih Butir Soal ({selectedTeachingClass?.subjectName ?? "Mapel"})
                    </p>
                    <p className="text-[11px] font-semibold text-teal-700">
                      {exQuestionIds.length} Soal Terpilih • Total Bobot{" "}
                      {selectedQuestionsTotalPoints} Poin (Dinormalisasi 0–100)
                    </p>
                  </div>

                  {availableSubjectQuestions.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExQuestionIds(
                            availableSubjectQuestions.map((q) => q.id),
                          )
                        }
                        className="min-h-10 rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        Pilih Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setExQuestionIds([])}
                        className="min-h-10 rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        Reset
                      </button>
                    </div>
                  )}
                </div>

                {availableSubjectQuestions.length === 0 ? (
                  <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                    Belum ada butir soal untuk mata pelajaran ini. Silakan buat
                    soal terlebih dahulu pada tab{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("bank")}
                      className="font-extrabold underline"
                    >
                      Bank Soal AKM
                    </button>
                    .
                  </div>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {availableSubjectQuestions.map((q) => {
                      const checked = exQuestionIds.includes(q.id);
                      return (
                        <label
                          key={q.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                            checked
                              ? "border-navy-800 bg-navy-50/70"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleExamQuestion(q.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-navy-900"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-navy-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {QUESTION_TYPE_SHORT[q.type]}
                              </span>
                              <span className="font-bold text-teal-700">
                                {q.points} Poin
                              </span>
                              <span className="text-[11px] text-slate-500">
                                • {q.difficulty}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-slate-800">
                              {q.prompt}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={busy || teachingClasses.length === 0}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-navy-800 disabled:opacity-50"
              >
                <BookOpenCheck className="h-4 w-4" />
                <span>
                  {busy
                    ? "Menyimpan..."
                    : editingExamId
                      ? "Simpan Perubahan Jadwal CBT"
                      : "Simpan & Buat Ruang Ujian CBT"}
                </span>
              </button>
            </form>
          </div>

          {/* Existing Exams List */}
          <div className="space-y-3 xl:col-span-6">
            {exams.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <CalendarClock className="mx-auto h-9 w-9 text-slate-400" />
                <p className="mt-2 text-sm font-bold text-slate-800">
                  Belum ada jadwal ujian CBT
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Susun paket soal dari Bank Soal AKM untuk membuat Kuis Modul,
                  PTS, PAS, atau Tryout UPK.
                </p>
              </div>
            ) : (
              exams.map((exam) => {
                const pendingCount = exam.attempts.filter(
                  (a) => a.status === "SUBMITTED",
                ).length;
                const activeCount = exam.attempts.filter(
                  (a) => a.status === "IN_PROGRESS",
                ).length;

                return (
                  <div
                    key={exam.id}
                    className={`rounded-2xl border bg-white p-4 shadow-xs ${
                      editingExamId === exam.id
                        ? "border-navy-800 ring-2 ring-navy-800/15"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg bg-navy-50 px-2.5 py-0.5 text-xs font-extrabold text-navy-900">
                            {EXAM_CATEGORY_LABELS[exam.category] ??
                              exam.category}
                          </span>
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-xs font-bold ${
                              exam.isPublished
                                ? "bg-teal-50 text-teal-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {exam.isPublished ? "Terbit" : "Draf"}
                          </span>
                          {exam.accessToken && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-extrabold text-amber-700">
                              <KeyRound className="h-3 w-3" />
                              {exam.accessToken}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900">
                          {exam.title}
                        </h3>
                        <p className="text-xs font-semibold text-slate-600">
                          {exam.subjectName} — {exam.classroomName}
                        </p>
                      </div>

                      <div className="text-right text-xs text-slate-500">
                        <p className="font-bold text-slate-800">
                          {exam.durationMinutes} Menit •{" "}
                          {exam.questionIds.length} Soal ({exam.totalPoints}{" "}
                          Poin)
                        </p>
                        <p>
                          Peserta: {exam.attempts.length}/{exam.studentCount}{" "}
                          Warga Belajar
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-2">
                      <div>
                        <span className="font-bold text-slate-700">Buka: </span>
                        {formatDateTimeId(exam.startAtIso)}
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">
                          Tutup:{" "}
                        </span>
                        {formatDateTimeId(exam.endAtIso)}
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">
                          Pengacakan:{" "}
                        </span>
                        {exam.shuffleQuestions ? "Soal Acak" : "Soal Urut"} •{" "}
                        {exam.shuffleOptions ? "Opsi Acak" : "Opsi Tetap"}
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">
                          Batas Pindah Tab:{" "}
                        </span>
                        {exam.maxTabSwitches > 0
                          ? `Maks. ${exam.maxTabSwitches}x`
                          : "Tanpa Auto-Submit"}
                      </div>
                    </div>

                    {(activeCount > 0 || pendingCount > 0) && (
                      <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                        {activeCount > 0 && (
                          <span className="rounded-lg bg-navy-50 px-2.5 py-1 font-bold text-navy-900">
                            {activeCount} Sedang Mengerjakan
                          </span>
                        )}
                        {pendingCount > 0 && (
                          <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-bold text-amber-700">
                            {pendingCount} Menunggu Koreksi Esai
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setMonitorExamId(exam.id);
                          setActiveTab("monitoring");
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800"
                      >
                        <MonitorCheck className="h-3.5 w-3.5" />
                        <span>Pantau & Koreksi ({exam.attempts.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditExam(exam)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleExamPublish(exam)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {exam.isPublished ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Jadikan Draf</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Terbitkan</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteExam(exam)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-rose-200 px-3 text-xs font-bold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: MONITORING LIVE & KOREKSI ESAI                               */}
      {/* =================================================================== */}
      {activeTab === "monitoring" && (
        <div className="space-y-4">
          {exams.length === 0 || !monitoredExam ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <MonitorCheck className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-2 text-sm font-bold text-slate-800">
                Belum ada ruang ujian CBT untuk dipantau
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Buat jadwal ujian terlebih dahulu pada tab Jadwal & Ruang CBT.
              </p>
            </div>
          ) : (
            <>
              {/* Exam Selector & Live Summary Bar */}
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
                            {ex.title} — {ex.classroomName} (
                            {ex.attempts.length} Peserta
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
                        monitoredExam.attempts.filter(
                          (a) => a.status === "IN_PROGRESS",
                        ).length
                      }
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3">
                    <p className="text-[11px] font-bold uppercase text-amber-700">
                      Menunggu Koreksi Esai
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-amber-600">
                      {
                        monitoredExam.attempts.filter(
                          (a) => a.status === "SUBMITTED",
                        ).length
                      }
                    </p>
                  </div>
                  <div className="rounded-xl bg-teal-50 p-3">
                    <p className="text-[11px] font-bold uppercase text-teal-700">
                      Selesai Dinilai
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-teal-700">
                      {
                        monitoredExam.attempts.filter(
                          (a) => a.status === "GRADED",
                        ).length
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

              {/* Student Attempts List */}
              {monitoredExam.attempts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <Clock className="mx-auto h-9 w-9 text-slate-400" />
                  <p className="mt-2 text-sm font-bold text-slate-800">
                    Belum ada Warga Belajar yang memulai sesi ujian ini
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Saat Warga Belajar masuk ke ruang CBT, status pengerjaan,
                    log pindah tab, dan tombol darurat akan tampil di sini.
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
                          {/* Student & Status Info */}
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
                                <strong>
                                  {formatDateTimeId(attempt.startedAtIso)}
                                </strong>
                              </span>
                              <span>
                                Kumpul:{" "}
                                <strong>
                                  {formatDateTimeId(attempt.submittedAtIso)}
                                </strong>
                              </span>
                              <span>
                                Skor Objektif:{" "}
                                <strong>{attempt.autoScore}</strong> poin
                              </span>
                              {hasEssays && (
                                <span>
                                  Skor Esai:{" "}
                                  <strong>{attempt.manualScore}</strong> poin
                                </span>
                              )}
                            </div>

                            {/* Tab-Switch Violation Badge & Timestamps */}
                            {attempt.tabSwitchCount > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-xs text-amber-900">
                                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                                <span className="font-bold">
                                  Peringatan Pindah Tab/Jendela:{" "}
                                  {attempt.tabSwitchCount}x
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

                          {/* Score Pill & Emergency Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-center">
                              <p className="text-[10px] font-bold uppercase text-slate-500">
                                Nilai Akhir (0–100)
                              </p>
                              <p className="text-lg font-extrabold text-slate-900">
                                {attempt.finalScore !== null
                                  ? attempt.finalScore
                                  : "—"}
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

                        {/* Inline Essay Grading Panel */}
                        {hasEssays &&
                          attempt.status !== "IN_PROGRESS" &&
                          isEssayPanelOpen &&
                          expandedAttemptId !== "__CLOSED__" && (
                            <div className="mt-4 space-y-3 rounded-2xl border border-navy-200 bg-navy-50/40 p-4">
                              <div className="flex items-center justify-between">
                                <h4 className="text-sm font-extrabold text-navy-900">
                                  Panel Koreksi Jawaban Esai —{" "}
                                  {attempt.studentName}
                                </h4>
                                <span className="text-xs font-semibold text-slate-600">
                                  {monitoredExam.essayQuestions.length} Butir
                                  Esai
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
            </>
          )}
        </div>
      )}
    </div>
  );
}
