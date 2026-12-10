"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  MessageSquare,
  Send,
  CornerDownRight,
  Trash2,
  ShieldCheck,
} from "lucide-react";

export interface ForumReplyItem {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAtLabel: string;
}

export interface ForumThreadItem {
  id: string;
  moduleId: string | null;
  moduleTitle: string | null;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAtLabel: string;
  replies: ForumReplyItem[];
}

export function ForumThreadSection({
  teachingAssignmentId,
  currentUserId,
  canModerateAll,
  modules,
  threads,
}: {
  teachingAssignmentId: string;
  currentUserId: string;
  canModerateAll: boolean;
  modules: Array<{ id: string; title: string }>;
  threads: ForumThreadItem[];
}) {
  const router = useRouter();
  const [filterModId, setFilterModId] = useState<string>("ALL");
  const [newModId, setNewModId] = useState<string>(modules[0]?.id ?? "");
  const [newContent, setNewContent] = useState("");
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const visibleThreads =
    filterModId === "ALL"
      ? threads
      : threads.filter((t) => (t.moduleId ?? "UMUM") === filterModId);

  async function submitPost(parentId: string | null, content: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/lms/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teachingAssignmentId,
          moduleId: parentId ? null : newModId || null,
          parentId,
          content,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal mengirim diskusi.");
        return;
      }
      if (parentId) {
        setReplyContent("");
        setReplyOpenId(null);
      } else {
        setNewContent("");
      }
      router.refresh();
    } catch {
      setError("Koneksi bermasalah saat mengirim pesan.");
    } finally {
      setBusy(false);
    }
  }

  async function removePost(postId: string) {
    if (!window.confirm("Hapus pesan diskusi ini?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/lms/forum?postId=${encodeURIComponent(postId)}`, {
        method: "DELETE",
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="diskusi"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
            <MessageSquare className="h-5 w-5 text-teal-700" />
            Forum Diskusi Modul ({threads.length} Topik)
          </h2>
          <p className="text-xs text-slate-500">
            Tanya-jawab materi modul antara Warga Belajar dan Tutor Pengampu.
          </p>
        </div>

        <select
          value={filterModId}
          onChange={(e) => setFilterModId(e.target.value)}
          aria-label="Filter diskusi per modul"
          className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Topik & Modul</option>
          <option value="UMUM">Diskusi Umum Mapel</option>
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Buat Topik Baru */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitPost(null, newContent);
        }}
        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-800">
            Mulai Pertanyaan / Diskusi Baru
          </label>
          <select
            value={newModId}
            onChange={(e) => setNewModId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">Umum Mata Pelajaran</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                Terkait: {m.title}
              </option>
            ))}
          </select>
        </div>

        <textarea
          required
          rows={2}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Tulis pertanyaan mengenai materi modul atau instruksi tugas..."
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy || newContent.trim().length < 3}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Kirim Diskusi
          </button>
        </div>
      </form>

      {/* Daftar Utas Diskusi */}
      {visibleThreads.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">
          Belum ada diskusi pada pilihan ini. Jadilah yang pertama bertanya!
        </p>
      ) : (
        <div className="space-y-3">
          {visibleThreads.map((thread) => (
            <div
              key={thread.id}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-900">
                    {thread.authorName}
                  </span>
                  {thread.authorRole === "TUTOR" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                      <ShieldCheck className="h-3 w-3" /> Tutor
                    </span>
                  )}
                  {thread.moduleTitle && (
                    <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-semibold text-navy-900">
                      {thread.moduleTitle}
                    </span>
                  )}
                  <span className="text-slate-400">{thread.createdAtLabel}</span>
                </div>

                {(canModerateAll || thread.authorId === currentUserId) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removePost(thread.id)}
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Hapus topik diskusi"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                {thread.content}
              </p>

              {/* Balasan */}
              {thread.replies.length > 0 && (
                <div className="mt-3 space-y-2 border-l-2 border-teal-200 pl-3.5">
                  {thread.replies.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-lg bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">
                            {rep.authorName}
                          </span>
                          {rep.authorRole === "TUTOR" && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                              <ShieldCheck className="h-3 w-3" /> Tutor
                            </span>
                          )}
                          <span className="text-slate-400">
                            {rep.createdAtLabel}
                          </span>
                        </div>
                        {(canModerateAll || rep.authorId === currentUserId) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => removePost(rep.id)}
                            className="text-slate-400 hover:text-red-600"
                            aria-label="Hapus balasan"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-slate-700">
                        {rep.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Tombol & Form Balas */}
              <div className="mt-3">
                {replyOpenId === thread.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitPost(thread.id, replyContent);
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      required
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      placeholder="Tulis balasan..."
                      className="min-h-10 flex-1 rounded-xl border border-slate-300 px-3 text-xs"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="submit"
                        disabled={busy || replyContent.trim().length < 3}
                        className="min-h-10 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        Balas
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyOpenId(null);
                          setReplyContent("");
                        }}
                        className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyOpenId(thread.id);
                      setReplyContent("");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
                  >
                    <CornerDownRight className="h-3.5 w-3.5" />
                    Balas ({thread.replies.length})
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
