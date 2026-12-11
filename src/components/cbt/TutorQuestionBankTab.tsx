"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Edit3,
  FileQuestion,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ChoiceOption, QuestionType } from "@/lib/cbt";
import {
  DEFAULT_OPTIONS,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPE_SHORT,
  type CbtNotice,
  type TutorQuestionItem,
  type TutorSubjectOption,
} from "./types";

export function TutorQuestionBankTab({
  subjects,
  questions,
  busy,
  setBusy,
  setNotice,
}: {
  subjects: TutorSubjectOption[];
  questions: TutorQuestionItem[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (n: CbtNotice) => void;
}) {
  const router = useRouter();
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
          ? "Butir soal berhasil diperbarui (nilai sesi terkait dihitung ulang otomatis)."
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

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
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
                <code className="rounded bg-white px-1 py-0.5 font-mono">|</code>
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
              Gunakan formulir di samping untuk menambahkan soal Pilihan Ganda,
              PG Kompleks, Isian Singkat, atau Esai.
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
                          const isRight = correctSet.has(opt.key.toUpperCase());
                          return (
                            <div
                              key={opt.key}
                              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                                isRight
                                  ? "border-teal-300 bg-teal-50 font-bold text-teal-900"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              <span className="font-extrabold">{opt.key}.</span>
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
  );
}
