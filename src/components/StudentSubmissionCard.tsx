"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Upload,
  Send,
  CheckCircle2,
  Clock,
  FileText,
  ExternalLink,
  MessageSquareQuote,
} from "lucide-react";
import { compressDocumentFile, formatBytes } from "@/lib/image-compress";

export interface StudentTaskData {
  id: string;
  type: string;
  title: string;
  description: string;
  subjectName: string;
  dueAtLabel: string;
  isOverdue?: boolean;
  maxScore: number;
  submission: {
    answerText: string | null;
    fileName: string | null;
    fileUrl: string | null;
    score: number | null;
    feedback: string | null;
    submittedAtLabel: string;
    isLate?: boolean;
  } | null;
}

export function StudentSubmissionCard({ task }: { task: StudentTaskData }) {
  const router = useRouter();
  const isGraded =
    task.submission !== null && task.submission.score !== null;

  const [openForm, setOpenForm] = useState(!task.submission);
  const [answerText, setAnswerText] = useState(
    task.submission?.answerText ?? "",
  );
  const [selectedFile, setSelectedFile] = useState<{
    file: File;
    info: string;
  } | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  async function onPickFile(raw: File | undefined) {
    if (!raw) return;
    setCompressing(true);
    setNotice(null);
    try {
      const res = await compressDocumentFile(raw);
      setSelectedFile({
        file: res.file,
        info: res.wasCompressed
          ? `${formatBytes(res.originalBytes)} → ${formatBytes(res.compressedBytes)}`
          : formatBytes(res.compressedBytes),
      });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Berkas tidak valid.",
      });
    } finally {
      setCompressing(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("assignmentId", task.id);
      fd.append("answerText", answerText);
      if (selectedFile) fd.append("file", selectedFile.file);

      const res = await fetch("/api/siswa/submissions", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal mengirim tugas." });
        return;
      }
      setSelectedFile(null);
      setOpenForm(false);
      setNotice({
        type: "ok",
        text: "Tugas berhasil dikumpulkan! Tutor akan segera memeriksa kiriman Anda.",
      });
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Koneksi bermasalah. Coba lagi." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                task.type === "PROJEK_P5"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-navy-50 text-navy-900"
              }`}
            >
              {task.type === "PROJEK_P5"
                ? "Projek P5 & Keterampilan"
                : "Tugas Mata Pelajaran"}
            </span>
            <span className="font-semibold text-teal-700">
              {task.subjectName}
            </span>
            <span className="text-slate-500">Tenggat: {task.dueAtLabel}</span>
          </div>
          <h3 className="mt-1.5 font-display text-base font-bold text-slate-900">
            {task.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {task.submission?.isLate && (
            <span className="rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-800">
              Terlambat Dikumpulkan
            </span>
          )}
          {isGraded ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Nilai: {task.submission?.score} / {task.maxScore}
            </span>
          ) : task.submission ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800">
              <Clock className="h-3.5 w-3.5" />
              Terkumpul
            </span>
          ) : task.isOverdue ? (
            <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800 ring-1 ring-rose-200">
              Lewat Tenggat (Masih Dapat Dikumpulkan)
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
              Belum Dikumpulkan
            </span>
          )}
        </div>
      </div>

      <p className="mt-2 whitespace-pre-line text-xs text-slate-600">
        {task.description}
      </p>

      {notice && (
        <div
          className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Ringkasan Kiriman & Komentar Tutor */}
      {task.submission && (
        <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-800">
              Kiriman Anda ({task.submission.submittedAtLabel})
            </span>
            {!isGraded && (
              <button
                type="button"
                onClick={() => setOpenForm((v) => !v)}
                className="font-semibold text-navy-900 hover:underline"
              >
                {openForm ? "Tutup Edit" : "Perbarui Kiriman"}
              </button>
            )}
          </div>

          {task.submission.answerText && (
            <p className="whitespace-pre-line text-slate-700">
              {task.submission.answerText}
            </p>
          )}

          {task.submission.fileName && task.submission.fileUrl && (
            <a
              href={task.submission.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-navy-900 hover:underline"
            >
              <FileText className="h-3.5 w-3.5" />
              {task.submission.fileName}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {task.submission.feedback && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-950">
              <p className="flex items-center gap-1.5 font-bold text-emerald-800">
                <MessageSquareQuote className="h-3.5 w-3.5" />
                Umpan Balik Tutor:
              </p>
              <p className="mt-1 whitespace-pre-line">
                {task.submission.feedback}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Form Kumpul Tugas */}
      {openForm && !isGraded && (
        <form
          onSubmit={onSubmit}
          className="mt-4 space-y-3 border-t border-slate-100 pt-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Jawaban Teks / Tautan Portofolio
            </label>
            <textarea
              rows={3}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Ketik jawaban langsung atau cantumkan penjelasan projek P5 Anda..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-navy-900 bg-white px-3.5 text-xs font-semibold text-navy-900 hover:bg-navy-50">
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {compressing
                    ? "Mengompresi..."
                    : selectedFile
                      ? "Ganti Foto/PDF"
                      : "Unggah Foto / PDF"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="sr-only"
                  disabled={compressing}
                  onChange={(e) => onPickFile(e.target.files?.[0])}
                />
              </label>
              {selectedFile && (
                <span className="text-xs font-medium text-teal-800">
                  {selectedFile.file.name} ({selectedFile.info})
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || compressing}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-700 px-4 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Mengirim..." : "Kumpul Tugas"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
