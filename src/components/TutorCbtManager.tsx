"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileQuestion,
  MonitorCheck,
} from "lucide-react";
import { TutorQuestionBankTab } from "./cbt/TutorQuestionBankTab";
import { TutorExamScheduleTab } from "./cbt/TutorExamScheduleTab";
import { TutorExamMonitorTab } from "./cbt/TutorExamMonitorTab";
import type {
  CbtNotice,
  TutorExamItem,
  TutorQuestionItem,
  TutorSubjectOption,
  TutorTeachingClassOption,
} from "./cbt/types";

export type {
  TutorAttemptAnswerItem,
  TutorExamAttemptItem,
  TutorExamEssayQuestion,
  TutorExamItem,
  TutorQuestionItem,
  TutorSubjectOption,
  TutorTeachingClassOption,
} from "./cbt/types";

type ActiveTab = "bank" | "exams" | "monitoring";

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
  const [notice, setNotice] = useState<CbtNotice>(null);

  const defaultMonitorExamId =
    (initialExamId && exams.some((e) => e.id === initialExamId)
      ? initialExamId
      : null) ??
    exams.find((e) => e.attempts.some((a) => a.status === "SUBMITTED"))?.id ??
    exams[0]?.id ??
    "";

  const [monitorExamId, setMonitorExamId] =
    useState<string>(defaultMonitorExamId);

  return (
    <div className="space-y-5">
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
            <span className="rounded-full bg-amber-700 px-2 py-0.5 text-xs font-extrabold text-white">
              {pendingEssayTotal} Esai
            </span>
          )}
        </button>
      </div>

      {activeTab === "bank" && (
        <TutorQuestionBankTab
          subjects={subjects}
          questions={questions}
          busy={busy}
          setBusy={setBusy}
          setNotice={setNotice}
        />
      )}

      {activeTab === "exams" && (
        <TutorExamScheduleTab
          teachingClasses={teachingClasses}
          questions={questions}
          exams={exams}
          busy={busy}
          setBusy={setBusy}
          setNotice={setNotice}
          onGoToBank={() => setActiveTab("bank")}
          onOpenMonitor={(examId) => {
            setMonitorExamId(examId);
            setActiveTab("monitoring");
          }}
        />
      )}

      {activeTab === "monitoring" && (
        <TutorExamMonitorTab
          exams={exams}
          monitorExamId={monitorExamId}
          setMonitorExamId={setMonitorExamId}
          busy={busy}
          setBusy={setBusy}
          setNotice={setNotice}
        />
      )}
    </div>
  );
}
