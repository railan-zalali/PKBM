"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Save, Sparkles, CheckCircle2, AlertTriangle } from "lucide-react";

export interface TutorGradeStudentRow {
  studentId: string;
  studentName: string;
  nisn: string;
  achievedSkk: number;
  autoAssignmentAvg: number;
  autoExamAvg: number;
  savedAssignmentScore: number;
  savedExamScore: number;
  savedCompetencyNote: string;
  hasSavedGrade: boolean;
}

export interface TutorGradeClassData {
  id: string;
  classroomName: string;
  subjectName: string;
  targetSkk: number;
  defaultAssignmentWeight: number;
  defaultExamWeight: number;
  students: TutorGradeStudentRow[];
}

function calcPredicate(score: number): string {
  if (score >= 88) return "A";
  if (score >= 76) return "B";
  if (score >= 65) return "C";
  return "D";
}

export function TutorNilaiManager({
  classes,
}: {
  classes: TutorGradeClassData[];
}) {
  const router = useRouter();
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? "");
  const activeClass =
    classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null;

  const [asgWeight, setAsgWeight] = useState<number>(
    activeClass?.defaultAssignmentWeight ?? 40,
  );
  const [examWeight, setExamWeight] = useState<number>(
    activeClass?.defaultExamWeight ?? 60,
  );

  const [rows, setRows] = useState<
    Record<
      string,
      { assignmentScore: number; examScore: number; competencyNote: string }
    >
  >(() => {
    const map: Record<
      string,
      { assignmentScore: number; examScore: number; competencyNote: string }
    > = {};
    for (const c of classes) {
      for (const s of c.students) {
        map[`${c.id}:${s.studentId}`] = {
          assignmentScore: s.hasSavedGrade
            ? s.savedAssignmentScore
            : s.autoAssignmentAvg,
          examScore: s.hasSavedGrade ? s.savedExamScore : s.autoExamAvg,
          competencyNote:
            s.savedCompetencyNote ||
            `Menunjukkan penguasaan kompetensi ${c.subjectName} yang baik dan aktif dalam pembelajaran.`,
        };
      }
    }
    return map;
  });

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRows((prev) => {
      const next = { ...prev };
      for (const c of classes) {
        for (const s of c.students) {
          const key = `${c.id}:${s.studentId}`;
          if (!next[key]) {
            next[key] = {
              assignmentScore: s.hasSavedGrade
                ? s.savedAssignmentScore
                : s.autoAssignmentAvg,
              examScore: s.hasSavedGrade ? s.savedExamScore : s.autoExamAvg,
              competencyNote:
                s.savedCompetencyNote ||
                `Menunjukkan penguasaan kompetensi ${c.subjectName} yang baik dan aktif dalam pembelajaran.`,
            };
          } else if (!s.hasSavedGrade) {
            next[key] = {
              ...next[key],
              assignmentScore: s.autoAssignmentAvg,
              examScore: s.autoExamAvg,
            };
          }
        }
      }
      return next;
    });
  }, [classes]);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  if (!activeClass) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Belum ada kelas ampuan pada akun Anda.
      </div>
    );
  }

  function pullAutoAverages() {
    const next = { ...rows };
    for (const s of activeClass.students) {
      const key = `${activeClass.id}:${s.studentId}`;
      next[key] = {
        ...next[key],
        assignmentScore: s.autoAssignmentAvg,
        examScore: s.autoExamAvg,
      };
    }
    setRows(next);
    setNotice({
      type: "ok",
      text: "Nilai rata-rata otomatis ditarik dari kiriman Tugas/P5 & hasil Ujian CBT.",
    });
  }

  async function saveClassGrades(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const entries = activeClass.students.map((s) => {
        const key = `${activeClass.id}:${s.studentId}`;
        const cur = rows[key];
        return {
          studentId: s.studentId,
          assignmentScore: cur?.assignmentScore ?? 0,
          examScore: cur?.examScore ?? 0,
          competencyNote:
            cur?.competencyNote ?? "Menguasai capaian pembelajaran dengan baik.",
        };
      });

      const res = await fetch("/api/tutor/grades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teachingAssignmentId: activeClass.id,
          assignmentWeight: asgWeight,
          examWeight,
          entries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal menyimpan nilai." });
        return;
      }
      setNotice({
        type: "ok",
        text: `Rekap nilai akhir ${activeClass.subjectName} berhasil disimpan untuk E-Rapor!`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Pemilih Kelas */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {classes.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setSelectedClassId(c.id);
              setAsgWeight(c.defaultAssignmentWeight);
              setExamWeight(c.defaultExamWeight);
              setNotice(null);
            }}
            className={`min-h-11 rounded-xl px-4 text-left text-xs font-semibold transition ${
              c.id === activeClass.id
                ? "bg-navy-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="block font-bold">{c.subjectName}</span>
            <span className="text-[11px] opacity-80">{c.classroomName}</span>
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

      <form
        onSubmit={saveClassGrades}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Bobot Tugas & P5 (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={asgWeight}
                onChange={(e) => {
                  const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setAsgWeight(v);
                  setExamWeight(100 - v);
                }}
                className="min-h-10 w-24 rounded-xl border border-slate-300 px-3 font-mono text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Bobot Kuis & Ujian CBT (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={examWeight}
                onChange={(e) => {
                  const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setExamWeight(v);
                  setAsgWeight(100 - v);
                }}
                className="min-h-10 w-24 rounded-xl border border-slate-300 px-3 font-mono text-xs font-bold"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={pullAutoAverages}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-700 px-3.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Tarik Rata-rata Tugas & CBT
          </button>
        </div>

        <div className="space-y-3">
          {activeClass.students.map((st) => {
            const key = `${activeClass.id}:${st.studentId}`;
            const cur = rows[key] ?? {
              assignmentScore: 0,
              examScore: 0,
              competencyNote: "",
            };
            const finalVal =
              Math.round(
                ((cur.assignmentScore * asgWeight + cur.examScore * examWeight) /
                  100) *
                  10,
              ) / 10;
            const pred = calcPredicate(finalVal);

            return (
              <div
                key={st.studentId}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      {st.studentName}{" "}
                      <span className="font-mono text-xs font-normal text-slate-500">
                        (NISN {st.nisn})
                      </span>
                    </p>
                    <p className="text-xs text-teal-700">
                      Capaian SKK: <strong>{st.achievedSkk}</strong> /{" "}
                      {activeClass.targetSkk} SKK
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Nilai Tugas/P5
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        value={cur.assignmentScore}
                        onChange={(e) =>
                          setRows({
                            ...rows,
                            [key]: {
                              ...cur,
                              assignmentScore: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="mt-0.5 min-h-9 w-20 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Nilai CBT
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        value={cur.examScore}
                        onChange={(e) =>
                          setRows({
                            ...rows,
                            [key]: {
                              ...cur,
                              examScore: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="mt-0.5 min-h-9 w-20 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
                      />
                    </div>
                    <div className="rounded-xl bg-navy-900 px-3 py-1.5 text-center text-white">
                      <p className="text-[10px] uppercase opacity-80">Akhir</p>
                      <p className="font-mono text-sm font-extrabold">
                        {finalVal} ({pred})
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Deskripsi Capaian Kompetensi E-Rapor *
                  </label>
                  <input
                    required
                    value={cur.competencyNote}
                    onChange={(e) =>
                      setRows({
                        ...rows,
                        [key]: { ...cur, competencyNote: e.target.value },
                      })
                    }
                    className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={busy || activeClass.students.length === 0}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {busy ? "Menyimpan..." : "Simpan Rekap Nilai Akhir untuk E-Rapor"}
        </button>
      </form>
    </div>
  );
}
