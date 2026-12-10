"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Plus,
  Trash2,
  Video,
  KeyRound,
  RefreshCw,
  Lock,
  Users,
  CheckCircle2,
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronUp,
  Save,
} from "lucide-react";
import {
  calculateTotalSkk,
  jpToSkk,
  type LearningMode,
} from "@/lib/skk";

export type AttendanceStatus = "HADIR" | "IZIN" | "SAKIT" | "ALPHA";

export interface TutorSessionItem {
  id: string;
  title: string;
  mode: LearningMode;
  durationJp: number;
  scheduledAtIso: string;
  scheduledAtLabel: string;
  meetingUrl: string | null;
  attendanceCode: string | null;
  codeExpiresAtIso: string | null;
  codeExpiresAtLabel: string | null;
  isCodeOpen: boolean;
  isManuallyClosed: boolean;
  notes: string | null;
  attendances: Record<string, AttendanceStatus>;
}

export interface TutorClassStudent {
  id: string;
  name: string;
  nisn: string;
  completedModuleIds: string[];
}

export interface TutorPresensiClassItem {
  id: string;
  classroomName: string;
  subjectName: string;
  subjectCode: string;
  subjectCategory: string;
  targetSkk: number;
  modules: Array<{ id: string; title: string; estimatedJp: number }>;
  students: TutorClassStudent[];
  sessions: TutorSessionItem[];
}

function getModeBadge(mode: LearningMode) {
  switch (mode) {
    case "TATAP_MUKA":
      return {
        label: "TATAP MUKA",
        conversion: "1 JP = 1 SKK",
        className: "bg-navy-50 text-navy-900 border border-navy-900/15",
      };
    case "TUTORIAL":
      return {
        label: "TUTORIAL",
        conversion: "2 JP = 1 SKK",
        className: "bg-teal-50 text-teal-700 border border-teal-700/20",
      };
    case "MANDIRI":
      return {
        label: "MANDIRI",
        conversion: "3 JP = 1 SKK",
        className: "bg-amber-50 text-amber-600 border border-amber-600/20",
      };
  }
}

function formatSkk(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, "");
}

function getDefaultDatetimeLocal(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:00`;
}

export function TutorPresensiManager({
  classes,
  initialClassId,
}: {
  classes: TutorPresensiClassItem[];
  initialClassId?: string;
}) {
  const router = useRouter();

  const validInitialId =
    classes.find((c) => c.id === initialClassId)?.id ?? classes[0]?.id ?? "";

  const [selectedClassId, setSelectedClassId] = useState<string>(validInitialId);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(
    classes.find((c) => c.id === validInitialId)?.sessions[0]?.id ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  // Create session form
  const [form, setForm] = useState({
    title: "",
    mode: "TATAP_MUKA" as LearningMode,
    durationJp: 2,
    scheduledAt: "2026-12-15T09:00",
    meetingUrl: "",
    notes: "",
    generateCode: true,
  });

  useEffect(() => {
    setForm((prev) => ({ ...prev, scheduledAt: getDefaultDatetimeLocal() }));
  }, []);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null,
    [classes, selectedClassId],
  );

  // Local manual attendance drafts keyed by sessionId -> studentId -> status
  const [draftAttendances, setDraftAttendances] = useState<
    Record<string, Record<string, AttendanceStatus>>
  >({});

  function getSessionDraft(sess: TutorSessionItem): Record<string, AttendanceStatus> {
    if (draftAttendances[sess.id]) {
      return draftAttendances[sess.id];
    }
    const base: Record<string, AttendanceStatus> = {};
    for (const st of activeClass?.students ?? []) {
      base[st.id] = sess.attendances[st.id] ?? "HADIR";
    }
    return base;
  }

  function setStudentAttendanceStatus(
    sess: TutorSessionItem,
    studentId: string,
    status: AttendanceStatus,
  ) {
    const current = getSessionDraft(sess);
    setDraftAttendances((prev) => ({
      ...prev,
      [sess.id]: {
        ...current,
        [studentId]: status,
      },
    }));
  }

  function markAllPresent(sess: TutorSessionItem) {
    if (!activeClass) return;
    const allPresent: Record<string, AttendanceStatus> = {};
    for (const st of activeClass.students) {
      allPresent[st.id] = "HADIR";
    }
    setDraftAttendances((prev) => ({
      ...prev,
      [sess.id]: allPresent,
    }));
  }

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    if (!activeClass) return;
    setBusy(true);
    setNotice(null);
    try {
      const scheduledIso = new Date(form.scheduledAt).toISOString();
      const res = await fetch("/api/tutor/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teachingAssignmentId: activeClass.id,
          title: form.title,
          mode: form.mode,
          durationJp: Number(form.durationJp),
          scheduledAt: scheduledIso,
          meetingUrl: form.meetingUrl.trim(),
          generateCode: form.generateCode,
          codeValidMinutes: 120,
          notes: form.notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal membuat sesi belajar." });
        return;
      }
      setForm((prev) => ({
        ...prev,
        title: "",
        meetingUrl: "",
        notes: "",
      }));
      setNotice({
        type: "ok",
        text: data.session?.attendanceCode
          ? `Sesi "${data.session.title}" berhasil dibuat! Kode Presensi Live: ${data.session.attendanceCode}`
          : `Sesi "${data.session?.title ?? form.title}" berhasil dijadwalkan.`,
      });
      if (data.session?.id) {
        setExpandedSessionId(data.session.id);
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshCode(
    sess: TutorSessionItem,
    options: { close?: boolean; regenerateNew?: boolean },
  ) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/sessions/${encodeURIComponent(sess.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "refreshCode",
          validMinutes: 90,
          close: Boolean(options.close),
          code:
            !options.close && !options.regenerateNew && sess.attendanceCode
              ? sess.attendanceCode
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal memperbarui kode presensi.",
        });
        return;
      }
      setNotice({
        type: "ok",
        text: options.close
          ? `Kode presensi untuk "${sess.title}" berhasil ditutup.`
          : `Kode presensi "${data.session?.attendanceCode}" aktif selama 90 menit ke depan!`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveManualAttendance(sess: TutorSessionItem) {
    if (!activeClass || activeClass.students.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const draft = getSessionDraft(sess);
      const entries = activeClass.students.map((st) => ({
        studentId: st.id,
        status: draft[st.id] ?? "HADIR",
      }));

      const res = await fetch(`/api/tutor/sessions/${encodeURIComponent(sess.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "recordAttendance",
          entries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Gagal menyimpan presensi manual.",
        });
        return;
      }
      setDraftAttendances((prev) => {
        const next = { ...prev };
        delete next[sess.id];
        return next;
      });
      setNotice({
        type: "ok",
        text: `Presensi manual (${entries.length} Warga Belajar) untuk "${sess.title}" berhasil disimpan & diakumulasikan ke SKK!`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSession(sess: TutorSessionItem) {
    if (
      !window.confirm(
        `Hapus sesi "${sess.title}" beserta catatan presensi pada sesi ini?`,
      )
    ) {
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tutor/sessions/${encodeURIComponent(sess.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal menghapus sesi." });
        return;
      }
      setNotice({ type: "ok", text: `Sesi "${sess.title}" berhasil dihapus.` });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const studentSkkRecap = useMemo(() => {
    if (!activeClass) return [];
    const moduleJpById = new Map(
      activeClass.modules.map((m) => [m.id, m.estimatedJp]),
    );

    return activeClass.students.map((st) => {
      const tatapMukaActs: Array<{ mode: LearningMode; jp: number }> = [];
      const tutorialActs: Array<{ mode: LearningMode; jp: number }> = [];
      const mandiriActs: Array<{ mode: LearningMode; jp: number }> = [];

      for (const sess of activeClass.sessions) {
        if (sess.attendances[st.id] === "HADIR") {
          if (sess.mode === "TATAP_MUKA") {
            tatapMukaActs.push({ mode: "TATAP_MUKA", jp: sess.durationJp });
          } else if (sess.mode === "TUTORIAL") {
            tutorialActs.push({ mode: "TUTORIAL", jp: sess.durationJp });
          } else {
            mandiriActs.push({ mode: "MANDIRI", jp: sess.durationJp });
          }
        }
      }

      let completedClassModules = 0;
      for (const modId of st.completedModuleIds) {
        const jp = moduleJpById.get(modId);
        if (jp !== undefined) {
          completedClassModules += 1;
          mandiriActs.push({ mode: "MANDIRI", jp });
        }
      }

      const skkTatapMuka = calculateTotalSkk(tatapMukaActs);
      const skkTutorial = calculateTotalSkk(tutorialActs);
      const skkMandiri = calculateTotalSkk(mandiriActs);
      const totalSkk = calculateTotalSkk([
        ...tatapMukaActs,
        ...tutorialActs,
        ...mandiriActs,
      ]);

      const jpTatapMuka = tatapMukaActs.reduce((s, a) => s + a.jp, 0);
      const jpTutorial = tutorialActs.reduce((s, a) => s + a.jp, 0);
      const jpMandiri = mandiriActs.reduce((s, a) => s + a.jp, 0);

      const pct =
        activeClass.targetSkk > 0
          ? Math.min(100, Math.round((totalSkk / activeClass.targetSkk) * 100))
          : 0;

      return {
        ...st,
        jpTatapMuka,
        skkTatapMuka,
        jpTutorial,
        skkTutorial,
        jpMandiri,
        skkMandiri,
        completedClassModules,
        totalSkk,
        pct,
      };
    });
  }, [activeClass]);

  if (classes.length === 0 || !activeClass) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Anda belum memiliki penugasan kelas ampuan pada tahun ajaran aktif ini.
      </div>
    );
  }

  const previewSkk = Math.round(jpToSkk(form.mode, Number(form.durationJp) || 0) * 100) / 100;

  return (
    <div className="space-y-6">
      {/* Class Switcher Pills */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
        <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Pilih Kelas & Rombel Ampuan
        </p>
        <div className="flex flex-wrap gap-2">
          {classes.map((cls) => {
            const active = cls.id === activeClass.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => {
                  setSelectedClassId(cls.id);
                  setExpandedSessionId(cls.sessions[0]?.id ?? null);
                  setNotice(null);
                }}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? "bg-navy-900 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span>
                  {cls.subjectName} — {cls.classroomName}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-teal-50 text-teal-700"
                  }`}
                >
                  Target {cls.targetSkk} SKK
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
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

      {/* Main Grid: Form Buat Sesi Blended + Daftar Sesi & Presensi */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Buat Sesi Blended */}
        <form
          onSubmit={handleCreateSession}
          className="space-y-3.5 self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="border-b border-slate-100 pb-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              {activeClass.classroomName} • {activeClass.subjectName}
            </p>
            <h2 className="font-display text-base font-bold text-slate-900">
              Jadwalkan Sesi Blended Learning
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              1 SKK = 1 JP Tatap Muka • 2 JP Tutorial • 3 JP Mandiri
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Judul / Topik Pertemuan *
            </label>
            <input
              required
              minLength={3}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Tutorial Daring Pembahasan Soal & Studi Kasus"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Moda Belajar *
              </label>
              <select
                value={form.mode}
                onChange={(e) =>
                  setForm({ ...form, mode: e.target.value as LearningMode })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs font-medium"
              >
                <option value="TATAP_MUKA">Tatap Muka (1 JP = 1 SKK)</option>
                <option value="TUTORIAL">Tutorial (2 JP = 1 SKK)</option>
                <option value="MANDIRI">Mandiri (3 JP = 1 SKK)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Durasi (1–12 JP) *
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  max={12}
                  value={form.durationJp}
                  onChange={(e) =>
                    setForm({ ...form, durationJp: Number(e.target.value) })
                  }
                  className="min-h-10 w-20 rounded-xl border border-slate-300 px-3 font-mono text-xs font-bold text-navy-900"
                />
                <span className="rounded-lg bg-teal-50 px-2.5 py-1.5 font-mono text-xs font-bold text-teal-700">
                  = {formatSkk(previewSkk)} SKK
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Waktu Pelaksanaan *
            </label>
            <input
              type="datetime-local"
              required
              value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tautan Zoom / Google Meet (Opsional)
            </label>
            <input
              type="url"
              value={form.meetingUrl}
              onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
              placeholder="https://meet.google.com/xxx-xxxx-xxx"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Catatan / Persiapan Warga Belajar (Opsional)
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Contoh: Bawa catatan modul unit 2 atau bergabung 5 menit sebelum mulai..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-navy-900/15 bg-navy-50/70 px-3.5 py-2 text-xs font-semibold text-navy-900">
            <input
              type="checkbox"
              checked={form.generateCode}
              onChange={(e) =>
                setForm({ ...form, generateCode: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 accent-navy-900"
            />
            <span>Buka Kode Presensi Otomatis (Aktif 120 Menit)</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {busy ? "Menyimpan Sesi..." : "Buat Sesi Blended"}
          </button>
        </form>

        {/* Daftar Sesi Kelas & Presensi */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <CalendarClock className="h-5 w-5 text-navy-900" />
              Daftar Sesi & Presensi ({activeClass.sessions.length} Sesi)
            </h2>
            <span className="text-xs text-slate-500">
              {activeClass.students.length} Warga Belajar Aktif di{" "}
              {activeClass.classroomName}
            </span>
          </div>

          {activeClass.sessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              Belum ada jadwal sesi Tatap Muka, Tutorial, maupun Mandiri pada mata
              pelajaran ini. Buat sesi pertama menggunakan formulir di samping.
            </div>
          ) : (
            activeClass.sessions.map((sess) => {
              const badge = getModeBadge(sess.mode);
              const sessionSkk =
                Math.round(jpToSkk(sess.mode, sess.durationJp) * 100) / 100;
              const isExpanded = expandedSessionId === sess.id;
              const recordedCount = Object.keys(sess.attendances).length;
              const hadirCount = Object.values(sess.attendances).filter(
                (st) => st === "HADIR",
              ).length;
              const draft = getSessionDraft(sess);

              return (
                <div
                  key={sess.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
                >
                  {/* Top Header */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono font-bold text-slate-800">
                          {sess.durationJp} JP = {formatSkk(sessionSkk)} SKK
                        </span>
                        <span className="text-slate-500">
                          {sess.scheduledAtLabel}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {sess.title}
                      </h3>
                      {sess.notes && (
                        <p className="text-xs text-slate-600">{sess.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {sess.meetingUrl && (
                        <a
                          href={sess.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Zoom / Meet
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteSession(sess)}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-2.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Hapus ${sess.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Kode Presensi Live Box */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-900/15 bg-navy-50/60 p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white">
                        <KeyRound className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Kode Presensi Live
                          </span>
                          {sess.isCodeOpen ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              {sess.codeExpiresAtLabel
                                ? `Aktif s.d. ${sess.codeExpiresAtLabel}`
                                : "Aktif (Terbuka)"}
                            </span>
                          ) : sess.attendanceCode ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {sess.isManuallyClosed
                                ? "Ditutup Tutor"
                                : "Kedaluwarsa"}
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              Belum Dibuka
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-lg font-extrabold tracking-widest text-navy-900">
                          {sess.attendanceCode ?? "------"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleRefreshCode(sess, {
                            close: false,
                            regenerateNew: !sess.attendanceCode,
                          })
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Buka / Perpanjang 90 Menit
                      </button>

                      {sess.attendanceCode && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleRefreshCode(sess, {
                              close: false,
                              regenerateNew: true,
                            })
                          }
                          className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          title="Buat kode acak baru 6 karakter"
                        >
                          Acak Baru
                        </button>
                      )}

                      {sess.isCodeOpen && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRefreshCode(sess, { close: true })}
                          className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Tutup Kode
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expandable Presensi Manual Warga Belajar */}
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSessionId(isExpanded ? null : sess.id)
                      }
                      className="flex min-h-10 w-full items-center justify-between rounded-xl px-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Users className="h-4 w-4 text-navy-900" />
                        Presensi Manual Warga Belajar ({hadirCount}/
                        {activeClass.students.length} Hadir • {recordedCount}{" "}
                        Tercatat)
                      </span>
                      <span className="inline-flex items-center gap-1 text-navy-900">
                        {isExpanded ? "Sembunyikan" : "Kelola Presensi"}
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                        {activeClass.students.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Belum ada Warga Belajar aktif di Rombel ini.
                          </p>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-600">
                                Pilih status kehadiran per Warga Belajar:
                              </p>
                              <button
                                type="button"
                                onClick={() => markAllPresent(sess)}
                                className="rounded-lg border border-teal-700/30 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-100"
                              >
                                Tandai Semua Hadir
                              </button>
                            </div>

                            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                              <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                                  <tr>
                                    <th className="px-3 py-2.5">Warga Belajar</th>
                                    <th className="px-3 py-2.5">
                                      Status Kehadiran
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {activeClass.students.map((st) => {
                                    const currentStatus =
                                      draft[st.id] ?? "HADIR";
                                    const savedStatus = sess.attendances[st.id];
                                    return (
                                      <tr key={st.id}>
                                        <td className="px-3 py-2.5">
                                          <p className="font-semibold text-slate-900">
                                            {st.name}
                                          </p>
                                          <p className="font-mono text-[11px] text-slate-500">
                                            NISN {st.nisn}
                                            {!savedStatus && (
                                              <span className="ml-1.5 font-sans text-amber-600">
                                                • Belum disimpan
                                              </span>
                                            )}
                                          </p>
                                        </td>
                                        <td className="px-3 py-2.5">
                                          <div
                                            role="radiogroup"
                                            aria-label={`Presensi ${st.name}`}
                                            className="flex flex-wrap gap-1.5"
                                          >
                                            {(
                                              [
                                                {
                                                  key: "HADIR",
                                                  activeCls:
                                                    "bg-emerald-600 text-white border-emerald-600",
                                                },
                                                {
                                                  key: "IZIN",
                                                  activeCls:
                                                    "bg-navy-800 text-white border-navy-800",
                                                },
                                                {
                                                  key: "SAKIT",
                                                  activeCls:
                                                    "bg-amber-600 text-white border-amber-600",
                                                },
                                                {
                                                  key: "ALPHA",
                                                  activeCls:
                                                    "bg-red-600 text-white border-red-600",
                                                },
                                              ] as const
                                            ).map((opt) => {
                                              const checked =
                                                currentStatus === opt.key;
                                              return (
                                                <button
                                                  key={opt.key}
                                                  type="button"
                                                  role="radio"
                                                  aria-checked={checked}
                                                  onClick={() =>
                                                    setStudentAttendanceStatus(
                                                      sess,
                                                      st.id,
                                                      opt.key,
                                                    )
                                                  }
                                                  className={`min-h-10 rounded-xl border px-3 text-[11px] font-bold transition ${
                                                    checked
                                                      ? opt.activeCls
                                                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                                  }`}
                                                >
                                                  {opt.key}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSaveManualAttendance(sess)}
                                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                              >
                                <Save className="h-4 w-4" />
                                {busy
                                  ? "Menyimpan..."
                                  : "Simpan Presensi Manual"}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Section: Rekap Ketercapaian SKK Blended Warga Belajar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Monitoring Beban Belajar Kurikulum Merdeka Kesetaraan
            </p>
            <h2 className="mt-0.5 flex items-center gap-2 font-display text-lg font-bold text-slate-900">
              <Award className="h-5 w-5 text-teal-700" />
              Rekap Ketercapaian SKK Blended Warga Belajar —{" "}
              {activeClass.subjectName} ({activeClass.classroomName})
            </h2>
          </div>
          <span className="rounded-xl bg-navy-50 px-3 py-1.5 font-mono text-xs font-bold text-navy-900">
            Target Mapel: {activeClass.targetSkk} SKK
          </span>
        </div>

        {studentSkkRecap.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            Belum ada Warga Belajar terdaftar di Rombel ini.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3.5 py-3">Warga Belajar</th>
                  <th className="px-3.5 py-3">SKK Tatap Muka (÷1)</th>
                  <th className="px-3.5 py-3">SKK Tutorial (÷2)</th>
                  <th className="px-3.5 py-3">SKK Modul Mandiri (÷3)</th>
                  <th className="px-3.5 py-3 w-64">
                    Total SKK / Target ({activeClass.targetSkk} SKK)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentSkkRecap.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-3">
                      <p className="font-bold text-slate-900">{st.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        NISN {st.nisn}
                      </p>
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="font-mono font-bold text-navy-900">
                        {formatSkk(st.skkTatapMuka)} SKK
                      </span>
                      <span className="ml-1 text-slate-500">
                        ({st.jpTatapMuka} JP)
                      </span>
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="font-mono font-bold text-teal-700">
                        {formatSkk(st.skkTutorial)} SKK
                      </span>
                      <span className="ml-1 text-slate-500">
                        ({st.jpTutorial} JP)
                      </span>
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="font-mono font-bold text-amber-600">
                        {formatSkk(st.skkMandiri)} SKK
                      </span>
                      <span className="ml-1 text-slate-500">
                        ({st.jpMandiri} JP • {st.completedClassModules}/
                        {activeClass.modules.length} modul)
                      </span>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-extrabold text-slate-900">
                          {formatSkk(st.totalSkk)} / {activeClass.targetSkk} SKK
                        </span>
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            st.pct >= 100 ? "text-emerald-700" : "text-teal-700"
                          }`}
                        >
                          {st.pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
                            st.pct >= 100 ? "bg-emerald-600" : "bg-teal-700"
                          }`}
                          style={{ width: `${st.pct}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
