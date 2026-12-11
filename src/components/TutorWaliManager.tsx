"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Send,
  Save,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Lock,
} from "lucide-react";

export interface WaliEnrollmentItem {
  enrollmentId: string;
  studentName: string;
  nisn: string;
  fundingType: string;
  subjectGrades: Array<{
    subjectName: string;
    category: string;
    finalScore: number | null;
    predicate: string | null;
  }>;
  autoAttendance: { sakit: number; izin: number; alpha: number };
  reportStatus: string;
  verifyCode: string | null;
  waliNotes: string;
  p5Notes: string;
  sickDays: number;
  permitDays: number;
  alphaDays: number;
  promotionDecision: string;
}

export interface WaliClassroomItem {
  id: string;
  name: string;
  academicPeriod: string;
  enrollments: WaliEnrollmentItem[];
}

export function TutorWaliManager({
  classrooms,
}: {
  classrooms: WaliClassroomItem[];
}) {
  const router = useRouter();
  const [selectedRoomId, setSelectedRoomId] = useState(
    classrooms[0]?.id ?? "",
  );
  const activeRoom =
    classrooms.find((c) => c.id === selectedRoomId) ?? classrooms[0] ?? null;

  const [forms, setForms] = useState<
    Record<
      string,
      {
        waliNotes: string;
        p5Notes: string;
        sickDays: number;
        permitDays: number;
        alphaDays: number;
        promotionDecision: string;
      }
    >
  >(() => {
    const init: Record<
      string,
      {
        waliNotes: string;
        p5Notes: string;
        sickDays: number;
        permitDays: number;
        alphaDays: number;
        promotionDecision: string;
      }
    > = {};
    for (const c of classrooms) {
      for (const e of c.enrollments) {
        init[e.enrollmentId] = {
          waliNotes:
            e.waliNotes ||
            `${e.studentName} mengikuti proses pembelajaran dengan baik dan disiplin menyelesaikan beban belajar SKK.`,
          p5Notes: e.p5Notes,
          sickDays: e.sickDays || e.autoAttendance.sakit,
          permitDays: e.permitDays || e.autoAttendance.izin,
          alphaDays: e.alphaDays || e.autoAttendance.alpha,
          promotionDecision:
            e.promotionDecision || "Tuntas Semester Berjalan",
        };
      }
    }
    return init;
  });

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  if (!activeRoom) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Anda belum ditugaskan sebagai Wali Rombel pada semester ini.
      </div>
    );
  }

  async function saveReport(enrollmentId: string, submitForApproval: boolean) {
    setBusyId(enrollmentId);
    setNotice(null);
    try {
      const f = forms[enrollmentId];
      const res = await fetch("/api/tutor/wali-rombel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId,
          ...f,
          submitForApproval,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal menyimpan rapor." });
        return;
      }
      setNotice({
        type: "ok",
        text: submitForApproval
          ? "Draf E-Rapor berhasil diajukan ke antrean pengesahan Kepala PKBM!"
          : "Catatan Wali Rombel disimpan sebagai draf.",
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {classrooms.length > 1 && (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
          {classrooms.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedRoomId(c.id)}
              className={`min-h-10 rounded-xl px-4 text-xs font-semibold ${
                c.id === activeRoom.id
                  ? "bg-navy-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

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

      <div className="space-y-5">
        {activeRoom.enrollments.map((enr) => {
          const f = forms[enr.enrollmentId];
          const locked = enr.reportStatus === "APPROVED";
          const gradedCount = enr.subjectGrades.filter(
            (g) => g.finalScore !== null,
          ).length;

          return (
            <div
              key={enr.enrollmentId}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {enr.studentName}{" "}
                    <span className="font-mono text-xs font-normal text-slate-500">
                      (NISN {enr.nisn})
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Kelengkapan Nilai Mapel: <strong>{gradedCount}</strong>/
                    {enr.subjectGrades.length} Mapel • {activeRoom.academicPeriod}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      enr.reportStatus === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : enr.reportStatus === "SUBMITTED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {enr.reportStatus === "APPROVED"
                      ? "SAH (TTD QR)"
                      : enr.reportStatus === "SUBMITTED"
                        ? "Menunggu TTD Kepala PKBM"
                        : "Draf Wali Rombel"}
                  </span>
                  {enr.verifyCode && (
                    <a
                      href={`/api/documents/pdf/${encodeURIComponent(enr.verifyCode)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-navy-900 px-3 text-xs font-semibold text-navy-900 hover:bg-navy-50"
                    >
                      <FileText className="h-3.5 w-3.5" /> Preview PDF
                    </a>
                  )}
                </div>
              </div>

              {/* Ringkasan Nilai Mapel */}
              <div className="grid gap-2 sm:grid-cols-2">
                {enr.subjectGrades.map((g, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      {g.subjectName}
                    </span>
                    {g.finalScore !== null ? (
                      <span className="font-mono font-bold text-navy-900">
                        {g.finalScore} ({g.predicate})
                      </span>
                    ) : (
                      <span className="text-amber-700">Belum diinput</span>
                    )}
                  </div>
                ))}
              </div>

              {/* Form Catatan & Presensi */}
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Sakit (Hari/Sesi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={locked}
                    value={f.sickDays}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [enr.enrollmentId]: {
                          ...f,
                          sickDays: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="min-h-9 w-full rounded-lg border border-slate-300 px-3 text-xs disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Izin
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={locked}
                    value={f.permitDays}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [enr.enrollmentId]: {
                          ...f,
                          permitDays: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="min-h-9 w-full rounded-lg border border-slate-300 px-3 text-xs disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Tanpa Keterangan
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={locked}
                    value={f.alphaDays}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [enr.enrollmentId]: {
                          ...f,
                          alphaDays: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="min-h-9 w-full rounded-lg border border-slate-300 px-3 text-xs disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Keputusan Semester
                  </label>
                  <input
                    disabled={locked}
                    value={f.promotionDecision}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [enr.enrollmentId]: {
                          ...f,
                          promotionDecision: e.target.value,
                        },
                      })
                    }
                    className="min-h-9 w-full rounded-lg border border-slate-300 px-3 text-xs disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Catatan Sikap & Motivasi Wali Rombel *
                  </label>
                  <textarea
                    rows={2}
                    disabled={locked}
                    value={f.waliNotes}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [enr.enrollmentId]: { ...f, waliNotes: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Catatan Projek Pemberdayaan & P5
                  </label>
                  <textarea
                    rows={2}
                    disabled={locked}
                    value={f.p5Notes}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [enr.enrollmentId]: { ...f, p5Notes: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
                  />
                </div>
              </div>

              {locked ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <Lock className="h-3.5 w-3.5" />
                  E-Rapor telah disahkan Kepala PKBM (Immutable).
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === enr.enrollmentId}
                    onClick={() => saveReport(enr.enrollmentId, false)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Save className="h-3.5 w-3.5" /> Simpan Draf
                  </button>
                  <button
                    type="button"
                    disabled={busyId === enr.enrollmentId}
                    onClick={() => saveReport(enr.enrollmentId, true)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Send className="h-3.5 w-3.5" /> Ajukan Pengesahan Kepala PKBM
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
