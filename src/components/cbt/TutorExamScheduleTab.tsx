"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  BookOpenCheck,
  CalendarClock,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  MonitorCheck,
  Trash2,
} from "lucide-react";
import {
  EXAM_CATEGORY_LABELS,
  QUESTION_TYPE_SHORT,
  defaultEndLocal,
  defaultStartLocal,
  formatDateTimeId,
  generateExamToken,
  isoToLocalInput,
  type CbtNotice,
  type TutorExamItem,
  type TutorQuestionItem,
  type TutorTeachingClassOption,
} from "./types";

export function TutorExamScheduleTab({
  teachingClasses,
  questions,
  exams,
  busy,
  setBusy,
  setNotice,
  onGoToBank,
  onOpenMonitor,
}: {
  teachingClasses: TutorTeachingClassOption[];
  questions: TutorQuestionItem[];
  exams: TutorExamItem[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (n: CbtNotice) => void;
  onGoToBank: () => void;
  onOpenMonitor: (examId: string) => void;
}) {
  const router = useRouter();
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

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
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
                Belum ada butir soal untuk mata pelajaran ini. Silakan buat soal
                terlebih dahulu pada tab{" "}
                <button
                  type="button"
                  onClick={onGoToBank}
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

      <div className="space-y-3 xl:col-span-6">
        {exams.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <CalendarClock className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-800">
              Belum ada jadwal ujian CBT
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Susun paket soal dari Bank Soal AKM untuk membuat Kuis Modul, PTS,
              PAS, atau Tryout UPK.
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
                        {EXAM_CATEGORY_LABELS[exam.category] ?? exam.category}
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
                      {exam.durationMinutes} Menit • {exam.questionIds.length}{" "}
                      Soal ({exam.totalPoints} Poin)
                    </p>
                    <p>
                      Peserta: {exam.attempts.length}/{exam.studentCount} Warga
                      Belajar
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-2">
                  <div>
                    <span className="font-bold text-slate-700">Buka: </span>
                    {formatDateTimeId(exam.startAtIso)}
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">Tutup: </span>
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
                    onClick={() => onOpenMonitor(exam.id)}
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
  );
}
