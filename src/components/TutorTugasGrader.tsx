"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ClipboardCheck,
  Plus,
  Pencil,
  X,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  FileText,
  Sparkles,
} from "lucide-react";

export interface GraderSubmissionItem {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  assignmentType: string;
  assignmentRubric: string;
  maxScore: number;
  teachingAssignmentId: string;
  classroomName: string;
  subjectName: string;
  studentName: string;
  studentNisn: string;
  answerText: string | null;
  fileName: string | null;
  mimeType: string | null;
  previewUrl: string | null;
  score: number | null;
  feedback: string | null;
  submittedAtLabel: string;
  isLate?: boolean;
}

export interface TutorAssignmentSummary {
  id: string;
  teachingAssignmentId: string;
  classroomName: string;
  subjectName: string;
  type: string;
  title: string;
  description: string;
  dueAtIso: string;
  dueAtLabel: string;
  maxScore: number;
  submissionCount: number;
  gradedCount: number;
  studentCount: number;
}

export function TutorTugasGrader({
  classes,
  assignments,
  submissions,
  initialClassId,
}: {
  classes: Array<{ id: string; label: string }>;
  assignments: TutorAssignmentSummary[];
  submissions: GraderSubmissionItem[];
  initialClassId?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"grader" | "manage">(
    submissions.some((s) => s.score === null) ? "grader" : "manage",
  );
  const [classFilter, setClassFilter] = useState<string>(initialClassId || "ALL");
  const [gradeFilter, setGradeFilter] = useState<"UNGRADED" | "GRADED" | "ALL">(
    submissions.some((s) => s.score === null) ? "UNGRADED" : "ALL",
  );
  const [selectedSubId, setSelectedSubId] = useState<string>(
    submissions.find((s) => s.score === null)?.id ?? submissions[0]?.id ?? "",
  );

  const filteredSubs = useMemo(() => {
    return submissions.filter((s) => {
      if (classFilter !== "ALL" && s.teachingAssignmentId !== classFilter)
        return false;
      if (gradeFilter === "UNGRADED" && s.score !== null) return false;
      if (gradeFilter === "GRADED" && s.score === null) return false;
      return true;
    });
  }, [submissions, classFilter, gradeFilter]);

  const activeSub =
    filteredSubs.find((s) => s.id === selectedSubId) ?? filteredSubs[0] ?? null;

  const [scoreInput, setScoreInput] = useState<string>(
    activeSub?.score !== null && activeSub?.score !== undefined
      ? String(activeSub.score)
      : "85",
  );
  const [feedbackInput, setFeedbackInput] = useState<string>(
    activeSub?.feedback ?? "",
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!activeSub) return;
    setScoreInput(
      activeSub.score !== null && activeSub.score !== undefined
        ? String(activeSub.score)
        : "85",
    );
    setFeedbackInput(activeSub.feedback ?? "");
  }, [activeSub?.id]);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  // Create / Edit Assignment form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [asgForm, setAsgForm] = useState({
    teachingAssignmentId: initialClassId || classes[0]?.id || "",
    type: "TUGAS",
    title: "",
    description: "",
    dueAt: "2026-12-30",
    maxScore: 100,
  });

  function startEditAssignment(asg: TutorAssignmentSummary) {
    setEditingId(asg.id);
    setAsgForm({
      teachingAssignmentId: asg.teachingAssignmentId,
      type: asg.type,
      title: asg.title,
      description: asg.description,
      dueAt: asg.dueAtIso,
      maxScore: asg.maxScore,
    });
    setNotice(null);
  }

  function cancelEditAssignment() {
    setEditingId(null);
    setAsgForm({
      teachingAssignmentId: initialClassId || classes[0]?.id || "",
      type: "TUGAS",
      title: "",
      description: "",
      dueAt: "2026-12-30",
      maxScore: 100,
    });
    setNotice(null);
  }

  function selectSubmission(sub: GraderSubmissionItem) {
    setSelectedSubId(sub.id);
    setScoreInput(sub.score !== null ? String(sub.score) : "85");
    setFeedbackInput(sub.feedback ?? "");
    setNotice(null);
  }

  async function submitGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSub) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/tutor/assignments/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: activeSub.id,
          score: Number(scoreInput),
          feedback: feedbackInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal menyimpan nilai." });
        return;
      }

      // Advance automatically to next ungraded submission
      const nextUngraded = filteredSubs.find(
        (s) => s.id !== activeSub.id && s.score === null,
      );
      if (nextUngraded) {
        selectSubmission(nextUngraded);
      }
      setNotice({
        type: "ok",
        text: `Nilai untuk ${activeSub.studentName} (${scoreInput}/${activeSub.maxScore}) berhasil disimpan!`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveAssignment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const isEditing = Boolean(editingId);
      const cleanDueDate = asgForm.dueAt.slice(0, 10);
      const dueAtPayload = `${cleanDueDate}T23:59:00+07:00`;
      const res = await fetch("/api/tutor/assignments", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEditing
            ? {
                id: editingId,
                type: asgForm.type,
                title: asgForm.title,
                description: asgForm.description,
                dueAt: dueAtPayload,
                maxScore: Number(asgForm.maxScore),
              }
            : {
                ...asgForm,
                dueAt: dueAtPayload,
              },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? (isEditing ? "Gagal memperbarui tugas." : "Gagal membuat tugas."),
        });
        return;
      }
      setEditingId(null);
      setAsgForm({
        ...asgForm,
        title: "",
        description: "",
        maxScore: 100,
      });
      setNotice({
        type: "ok",
        text: isEditing
          ? "Perubahan tugas / projek P5 berhasil disimpan."
          : "Penugasan berhasil diterbitkan ke kelas warga belajar.",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteAssignment(id: string, title: string) {
    if (!window.confirm(`Hapus "${title}" beserta seluruh kiriman warga belajar?`))
      return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tutor/assignments?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setNotice({ type: "ok", text: "Tugas berhasil dihapus." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const ungradedTotal = submissions.filter((s) => s.score === null).length;

  return (
    <div className="space-y-6">
      {/* Mode Switcher & Class Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("grader")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold transition sm:text-sm ${
              tab === "grader"
                ? "bg-navy-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Quick Grader ({ungradedTotal} Menunggu)
          </button>
          <button
            type="button"
            onClick={() => setTab("manage")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold transition sm:text-sm ${
              tab === "manage"
                ? "bg-navy-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ClipboardCheck className="h-4 w-4" />
            Daftar & Buat Tugas / P5 ({assignments.length})
          </button>
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Kelas Ampuan</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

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

      {/* TAB 1: QUICK GRADER SIDE-BY-SIDE */}
      {tab === "grader" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "UNGRADED" as const, label: "Menunggu Penilaian" },
              { key: "GRADED" as const, label: "Sudah Dinilai" },
              { key: "ALL" as const, label: "Semua Kiriman" },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setGradeFilter(f.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  gradeFilter === f.key
                    ? "bg-teal-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Submission Queue */}
            <div className="space-y-2.5 lg:col-span-4">
              {filteredSubs.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                  Tidak ada kiriman tugas pada filter ini.
                </div>
              ) : (
                filteredSubs.map((sub) => {
                  const selected = activeSub?.id === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => selectSubmission(sub)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        selected
                          ? "border-navy-900 bg-navy-50/70 ring-2 ring-navy-900/15"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              sub.assignmentType === "PROJEK_P5"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-navy-50 text-navy-900"
                            }`}
                          >
                            {sub.assignmentType === "PROJEK_P5" ? "Projek P5" : "Tugas"}
                          </span>
                          {sub.isLate && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                              Terlambat
                            </span>
                          )}
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            sub.score !== null
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {sub.score !== null
                            ? `${sub.score}/${sub.maxScore}`
                            : "Belum Dinilai"}
                        </span>
                      </div>
                      <p className="mt-1.5 font-display text-sm font-bold text-slate-900">
                        {sub.studentName}
                      </p>
                      <p className="text-xs font-medium text-slate-700">
                        {sub.assignmentTitle}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {sub.subjectName} • Dikirim {sub.submittedAtLabel}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Side-by-Side Preview & Score Form */}
            <div className="lg:col-span-8">
              {!activeSub ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  Pilih kiriman warga belajar di sebelah kiri untuk menilai.
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-teal-700">
                        {activeSub.classroomName} • {activeSub.subjectName}
                      </p>
                      {activeSub.isLate && (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                          Dikumpulkan Terlambat ({activeSub.submittedAtLabel})
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {activeSub.studentName}{" "}
                      <span className="font-mono text-xs font-normal text-slate-500">
                        (NISN {activeSub.studentNisn})
                      </span>
                    </h2>
                    <p className="text-xs font-semibold text-slate-700">
                      {activeSub.assignmentTitle}
                    </p>
                  </div>

                  {/* Jawaban Teks & Preview Lampiran Berdampingan */}
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <p className="text-xs font-bold text-slate-700">
                          Jawaban / Laporan Warga Belajar:
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-xs text-slate-800">
                          {activeSub.answerText ||
                            "(Warga belajar hanya mengunggah lampiran berkas tanpa teks tambahan)"}
                        </p>
                      </div>

                      <details className="rounded-xl border border-slate-200 p-3 text-xs">
                        <summary className="cursor-pointer font-bold text-slate-700">
                          Lihat Rubrik & Instruksi Tugas
                        </summary>
                        <p className="mt-2 whitespace-pre-line text-slate-600">
                          {activeSub.assignmentRubric}
                        </p>
                      </details>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-900/5 p-3">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                          <FileText className="h-3.5 w-3.5" />
                          {activeSub.fileName ?? "Tanpa Berkas Lampiran"}
                        </span>
                        {activeSub.previewUrl && (
                          <a
                            href={activeSub.previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-navy-900 hover:underline"
                          >
                            Tab Baru <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      {!activeSub.previewUrl ? (
                        <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-400">
                          Tidak ada foto/PDF terlampir
                        </div>
                      ) : activeSub.mimeType?.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={activeSub.previewUrl}
                          alt={activeSub.fileName ?? "Lampiran tugas"}
                          className="max-h-64 w-full rounded-lg border border-slate-200 bg-white object-contain"
                        />
                      ) : (
                        <iframe
                          src={activeSub.previewUrl}
                          title={activeSub.fileName ?? "Lampiran PDF"}
                          className="h-64 w-full rounded-lg border border-slate-200 bg-white"
                        />
                      )}
                    </div>
                  </div>

                  {/* Form Input Nilai & Umpan Balik */}
                  <form
                    onSubmit={submitGrade}
                    className="space-y-3 border-t border-slate-100 pt-4"
                  >
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Nilai (0 – {activeSub.maxScore}) *
                        </label>
                        <input
                          type="number"
                          required
                          min={0}
                          max={activeSub.maxScore}
                          value={scoreInput}
                          onChange={(e) => setScoreInput(e.target.value)}
                          className="min-h-11 w-28 rounded-xl border border-slate-300 px-3 font-mono text-base font-bold text-navy-900"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5 pb-1">
                        {[75, 80, 85, 90, 95, 100]
                          .filter((preset) => preset <= activeSub.maxScore)
                          .map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setScoreInput(String(preset))}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 hover:border-navy-900 hover:bg-navy-50"
                            >
                              {preset}
                            </button>
                          ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Catatan Umpan Balik Tutor (Tampil di Portal Warga Belajar)
                      </label>
                      <textarea
                        rows={2}
                        value={feedbackInput}
                        onChange={(e) => setFeedbackInput(e.target.value)}
                        placeholder="Berikan apresiasi dan saran perbaikan yang membangun..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {busy ? "Menyimpan..." : "Simpan Nilai & Umpan Balik"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUAT & KELOLA DAFTAR TUGAS / PROJEK P5 */}
      {tab === "manage" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={saveAssignment}
            className="space-y-3.5 self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingId
                  ? "Edit Tugas / Projek P5"
                  : "Buat Tugas / Projek P5 Baru"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEditAssignment}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Batal Edit
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kelas Ampuan *
              </label>
              <select
                required
                disabled={Boolean(editingId)}
                value={asgForm.teachingAssignmentId}
                onChange={(e) =>
                  setAsgForm({
                    ...asgForm,
                    teachingAssignmentId: e.target.value,
                  })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs disabled:bg-slate-100 disabled:text-slate-500"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jenis Penugasan *
                </label>
                <select
                  value={asgForm.type}
                  onChange={(e) =>
                    setAsgForm({ ...asgForm, type: e.target.value })
                  }
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                >
                  <option value="TUGAS">Tugas Mata Pelajaran</option>
                  <option value="PROJEK_P5">Projek P5 & Keterampilan</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tenggat *
                </label>
                <input
                  type="date"
                  required
                  value={asgForm.dueAt}
                  onChange={(e) =>
                    setAsgForm({ ...asgForm, dueAt: e.target.value })
                  }
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Skor Maks *
                </label>
                <input
                  type="number"
                  required
                  min={10}
                  max={1000}
                  value={asgForm.maxScore}
                  onChange={(e) =>
                    setAsgForm({ ...asgForm, maxScore: Number(e.target.value) })
                  }
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Judul Tugas / Projek *
              </label>
              <input
                required
                value={asgForm.title}
                onChange={(e) =>
                  setAsgForm({ ...asgForm, title: e.target.value })
                }
                placeholder="Contoh: Projek P5 Dokumentasi Usaha Kuliner Lokal"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Instruksi & Rubrik Penilaian *
              </label>
              <textarea
                required
                rows={4}
                value={asgForm.description}
                onChange={(e) =>
                  setAsgForm({ ...asgForm, description: e.target.value })
                }
                placeholder="Jelaskan langkah pengerjaan, bentuk pengumpulan (foto/PDF/teks), dan kriteria penilaian..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy || classes.length === 0}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-50 ${
                  editingId
                    ? "bg-teal-700 hover:bg-teal-800"
                    : "bg-navy-900 hover:bg-navy-800"
                }`}
              >
                {editingId ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Simpan Perubahan
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Terbitkan Penugasan
                  </>
                )}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEditAssignment}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal Edit
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {assignments
              .filter(
                (a) =>
                  classFilter === "ALL" ||
                  a.teachingAssignmentId === classFilter,
              )
              .map((asg) => (
                <div
                  key={asg.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            asg.type === "PROJEK_P5"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-navy-50 text-navy-900"
                          }`}
                        >
                          {asg.type === "PROJEK_P5"
                            ? "Projek P5 & Keterampilan"
                            : "Tugas Mapel"}
                        </span>
                        <span className="font-semibold text-teal-700">
                          {asg.subjectName} ({asg.classroomName})
                        </span>
                        <span className="text-slate-500">
                          Tenggat: {asg.dueAtLabel}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                        {asg.title}
                      </h3>
                      <p className="mt-1 whitespace-pre-line text-xs text-slate-600">
                        {asg.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEditAssignment(asg)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:border-navy-900 hover:bg-navy-50 hover:text-navy-900"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteAssignment(asg.id, asg.title)}
                        className="inline-flex min-h-9 items-center justify-center rounded-xl border border-slate-200 px-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Hapus ${asg.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    <span className="text-slate-600">
                      Terkumpul: <strong>{asg.submissionCount}</strong>/
                      {asg.studentCount} warga belajar • Dinilai:{" "}
                      <strong>{asg.gradedCount}</strong>
                    </span>
                    {asg.submissionCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setClassFilter(asg.teachingAssignmentId);
                          setGradeFilter("ALL");
                          setTab("grader");
                        }}
                        className="font-semibold text-navy-900 hover:underline"
                      >
                        Buka di Quick Grader →
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
