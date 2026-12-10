"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  FileText,
  Video,
  CheckCircle2,
  AlertTriangle,
  X,
  Upload,
} from "lucide-react";
import {
  ForumThreadSection,
  type ForumThreadItem,
} from "@/components/ForumThreadSection";

export interface TutorClassModuleItem {
  id: string;
  title: string;
  summary: string;
  content: string;
  videoUrl: string | null;
  attachmentName: string | null;
  attachmentUrl: string | null;
  estimatedJp: number;
  orderIndex: number;
  isPublished: boolean;
  completedCount: number;
}

export interface TutorClassData {
  id: string;
  classroomName: string;
  subjectName: string;
  targetSkk: number;
  studentCount: number;
  modules: TutorClassModuleItem[];
  threads: ForumThreadItem[];
}

export function TutorModulManager({
  classes,
  initialClassId,
  currentUserId,
}: {
  classes: TutorClassData[];
  initialClassId: string;
  currentUserId: string;
}) {
  const router = useRouter();
  const [selectedClassId, setSelectedClassId] = useState(
    classes.some((c) => c.id === initialClassId)
      ? initialClassId
      : classes[0]?.id ?? "",
  );
  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    summary: "",
    content: "",
    videoUrl: "",
    estimatedJp: 3,
    orderIndex: (activeClass?.modules.length ?? 0) + 1,
    isPublished: true,
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  if (!activeClass) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Anda belum memiliki penugasan kelas mata pelajaran. Hubungi Admin PKBM.
      </div>
    );
  }

  function resetForm(nextOrder?: number) {
    setEditingId(null);
    setPdfFile(null);
    setForm({
      title: "",
      summary: "",
      content: "",
      videoUrl: "",
      estimatedJp: 3,
      orderIndex: nextOrder ?? activeClass.modules.length + 1,
      isPublished: true,
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("teachingAssignmentId", activeClass.id);
      fd.append("title", form.title);
      fd.append("summary", form.summary);
      fd.append("content", form.content);
      fd.append("videoUrl", form.videoUrl);
      fd.append("estimatedJp", String(form.estimatedJp));
      fd.append("orderIndex", String(form.orderIndex));
      fd.append("isPublished", String(form.isPublished));
      if (pdfFile) fd.append("attachment", pdfFile);

      const url = editingId
        ? `/api/tutor/modules/${editingId}`
        : "/api/tutor/modules";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal menyimpan modul." });
        return;
      }

      setNotice({
        type: "ok",
        text: editingId
          ? "Modul berhasil diperbarui."
          : "Modul baru berhasil disimpan.",
      });
      resetForm(activeClass.modules.length + 2);
      router.refresh();
    } catch {
      setNotice({ type: "err", text: "Koneksi bermasalah." });
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(mod: TutorClassModuleItem) {
    setBusy(true);
    try {
      const res = await fetch(`/api/tutor/modules/${mod.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !mod.isPublished }),
      });
      if (res.ok) {
        setNotice({
          type: "ok",
          text: mod.isPublished
            ? `${mod.title} dijadikan Draft.`
            : `${mod.title} diterbitkan untuk warga belajar.`,
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteModule(mod: TutorClassModuleItem) {
    if (!window.confirm(`Hapus ${mod.title} secara permanen?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tutor/modules/${mod.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setNotice({ type: "ok", text: "Modul berhasil dihapus." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Pemilih Kelas Ampuan */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {classes.map((cls) => (
          <button
            key={cls.id}
            type="button"
            onClick={() => {
              setSelectedClassId(cls.id);
              setEditingId(null);
              setNotice(null);
            }}
            className={`min-h-11 rounded-xl px-4 text-left text-xs font-semibold transition ${
              cls.id === activeClass.id
                ? "bg-navy-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="block font-bold">{cls.subjectName}</span>
            <span className="text-[11px] opacity-80">{cls.classroomName}</span>
          </button>
        ))}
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

      {/* Form & Daftar Modul */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              {editingId ? "Edit Modul Belajar" : "Buat Modul Baru"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"
              >
                <X className="h-3.5 w-3.5" /> Batal
              </button>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Judul Bab / Modul *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Modul 3: Menulis Teks Eksposisi"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Urutan Modul
              </label>
              <input
                type="number"
                min={1}
                value={form.orderIndex}
                onChange={(e) =>
                  setForm({ ...form, orderIndex: Number(e.target.value) || 1 })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Beban Mandiri (JP) *
              </label>
              <input
                type="number"
                min={1}
                max={24}
                value={form.estimatedJp}
                onChange={(e) =>
                  setForm({ ...form, estimatedJp: Number(e.target.value) || 3 })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
              />
              <p className="mt-0.5 text-[10px] text-slate-500">
                3 JP Mandiri = 1 SKK
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Ringkasan Singkat *
            </label>
            <input
              required
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Tujuan belajar singkat..."
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Materi Teks Terstruktur *
            </label>
            <textarea
              required
              rows={5}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Tulis uraian materi yang bisa dibaca langsung dengan hemat kuota di HP warga belajar..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Link Video YouTube / Google Drive (Opsional)
            </label>
            <input
              type="url"
              value={form.videoUrl}
              onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=..."
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Lampiran PDF / Gambar Materi (Maks 2 MB, Privat)
            </label>
            <label className="flex min-h-10 cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-700 hover:bg-slate-100">
              <span className="truncate">
                {pdfFile ? pdfFile.name : "Pilih file PDF / gambar materi..."}
              </span>
              <Upload className="h-4 w-4 shrink-0 text-navy-900" />
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) =>
                setForm({ ...form, isPublished: e.target.checked })
              }
              className="h-4 w-4 rounded"
            />
            Terbitkan modul (langsung tampil di portal Warga Belajar)
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {busy
              ? "Menyimpan..."
              : editingId
                ? "Simpan Perubahan Modul"
                : "Tambah Modul"}
          </button>
        </form>

        <div className="space-y-3 lg:col-span-7">
          {activeClass.modules.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Belum ada modul di kelas ini. Buat modul pertama di sebelah kiri.
            </div>
          ) : (
            activeClass.modules.map((mod) => (
              <div
                key={mod.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono font-bold text-navy-900">
                        Urutan #{mod.orderIndex}
                      </span>
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-700">
                        Mandiri {mod.estimatedJp} JP (
                        {(mod.estimatedJp / 3).toFixed(1)} SKK)
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          mod.isPublished
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {mod.isPublished ? "Terbit" : "Draft"}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                      {mod.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">{mod.summary}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>
                        Diselesaikan: <strong>{mod.completedCount}</strong>/
                        {activeClass.studentCount} warga belajar
                      </span>
                      {mod.attachmentName && (
                        <span className="inline-flex items-center gap-1 text-navy-900">
                          <FileText className="h-3.5 w-3.5" />
                          {mod.attachmentUrl ? (
                            <a
                              href={mod.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                            >
                              {mod.attachmentName}
                            </a>
                          ) : (
                            mod.attachmentName
                          )}
                        </span>
                      )}
                      {mod.videoUrl && (
                        <span className="inline-flex items-center gap-1 text-teal-700">
                          <Video className="h-3.5 w-3.5" /> Video Tersemat
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(mod.id);
                      setPdfFile(null);
                      setForm({
                        title: mod.title,
                        summary: mod.summary,
                        content: mod.content,
                        videoUrl: mod.videoUrl ?? "",
                        estimatedJp: mod.estimatedJp,
                        orderIndex: mod.orderIndex,
                        isPublished: mod.isPublished,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => togglePublish(mod)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {mod.isPublished ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Jadikan Draft
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Terbitkan
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deleteModule(mod)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Forum Diskusi Kelas */}
      <ForumThreadSection
        teachingAssignmentId={activeClass.id}
        currentUserId={currentUserId}
        canModerateAll={true}
        modules={activeClass.modules.map((m) => ({ id: m.id, title: m.title }))}
        threads={activeClass.threads}
      />
    </div>
  );
}
