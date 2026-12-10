import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Hourglass,
  MessageSquareQuote,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import {
  computeRemainingSeconds,
  safeParseJson,
  seededShuffle,
  type ChoiceOption,
  type QuestionType,
} from "@/lib/cbt";
import { prisma } from "@/lib/prisma";
import {
  CbtExamRoom,
  type InitialAnswerEntry,
  type SafeCbtQuestion,
} from "@/components/CbtExamRoom";

export const dynamic = "force-dynamic";

function formatCategoryLabel(category: string): string {
  switch (category) {
    case "KUIS_MODUL":
      return "KUIS MODUL";
    case "PTS":
      return "PTS";
    case "PAS":
      return "PAS";
    case "TRYOUT_UPK":
      return "TRYOUT UPK";
    default:
      return category.replace(/_/g, " ");
  }
}

function formatQuestionTypeLabel(type: string): string {
  switch (type) {
    case "PG":
      return "Pilihan Ganda";
    case "PG_KOMPLEKS":
      return "Pilihan Ganda Kompleks";
    case "ISIAN_SINGKAT":
      return "Isian Singkat";
    case "ESAI":
      return "Esai / Uraian";
    default:
      return type;
  }
}

function formatDateTimeId(date: Date | null): string {
  if (!date) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function SiswaExamRoomPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const { examId } = await params;

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    select: { id: true },
  });
  if (!student) redirect("/masuk");

  const exam = await prisma.exam.findFirst({
    where: {
      id: examId,
      isPublished: true,
      teachingAssignment: {
        classroom: {
          enrollments: {
            some: { studentId: student.id, status: "AKTIF" },
          },
        },
      },
    },
    include: {
      teachingAssignment: {
        include: {
          subject: { select: { name: true } },
          classroom: { select: { name: true } },
        },
      },
      questions: {
        orderBy: { orderIndex: "asc" },
        include: { question: true },
      },
      attempts: {
        where: { studentId: student.id },
        include: { answers: true },
        take: 1,
      },
    },
  });

  if (!exam) redirect("/siswa/ujian");

  const attempt = exam.attempts[0];
  if (!attempt) {
    // Redirect to list so schedule window & token validation run cleanly via start flow
    redirect("/siswa/ujian");
  }

  const categoryLabel = formatCategoryLabel(exam.category);

  // ---------------------------------------------------------------------------
  // CASE A: Attempt Finished (SUBMITTED or GRADED) -> Ringkasan Hasil Ujian
  // ---------------------------------------------------------------------------
  if (attempt.status !== "IN_PROGRESS") {
    const isGraded = attempt.status === "GRADED";
    const answerByQuestionId = new Map(
      attempt.answers.map((a) => [a.questionId, a]),
    );

    return (
      <div className="space-y-6">
        <div>
          <Link
            href="/siswa/ujian"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-900 transition hover:bg-navy-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Daftar Ujian</span>
          </Link>
        </div>

        {/* Result Summary Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {categoryLabel}
                </span>
                <span className="font-bold text-teal-700">
                  {exam.teachingAssignment.subject.name}
                </span>
                <span className="text-slate-400">•</span>
                <span className="text-slate-600">
                  {exam.teachingAssignment.classroom.name}
                </span>
              </div>
              <h1 className="mt-1.5 font-display text-2xl font-extrabold text-slate-900">
                Ringkasan Hasil Ujian: {exam.title}
              </h1>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                isGraded
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-teal-200 bg-teal-50 text-teal-800"
              }`}
            >
              {isGraded ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Selesai • Dinilai</span>
                </>
              ) : (
                <>
                  <Hourglass className="h-4 w-4" />
                  <span>Selesai • Menunggu Koreksi Esai</span>
                </>
              )}
            </span>
          </div>

          {/* Attempt Metadata Grid */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Clock className="h-3.5 w-3.5 text-navy-900" />
                Waktu Mulai
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatDateTimeId(attempt.startedAt)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                Waktu Dikumpulkan
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatDateTimeId(attempt.submittedAt)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                Catatan Pindah Tab
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {attempt.tabSwitchCount}
                {exam.maxTabSwitches > 0
                  ? ` / ${exam.maxTabSwitches} batas maks`
                  : " kali"}
              </p>
            </div>
          </div>

          {/* Score Section */}
          <div className="mt-5">
            {exam.showScore ? (
              isGraded && attempt.finalScore !== null ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                      <Award className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                        Nilai Akhir Warga Belajar
                      </p>
                      <p className="font-display text-3xl font-extrabold text-emerald-950">
                        {attempt.finalScore}{" "}
                        <span className="text-base font-semibold text-emerald-700">
                          / 100
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-emerald-900">
                    <p>
                      Skor Objektif: <strong>{attempt.autoScore}</strong> poin
                    </p>
                    <p>
                      Skor Esai (Tutor): <strong>{attempt.manualScore}</strong>{" "}
                      poin
                    </p>
                    <p>
                      Total Poin:{" "}
                      <strong>
                        {attempt.autoScore + attempt.manualScore} /{" "}
                        {attempt.maxTotalPoints}
                      </strong>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5 text-teal-950">
                  <div className="flex items-start gap-3">
                    <Hourglass className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                    <div>
                      <p className="font-display text-base font-extrabold text-teal-900">
                        Skor Objektif Sementara: {attempt.autoScore} /{" "}
                        {attempt.maxTotalPoints} Poin
                      </p>
                      <p className="mt-1 text-xs text-teal-800">
                        Ujian ini memuat soal Esai / Uraian yang sedang menunggu
                        pemeriksaan manual oleh Tutor. Nilai akhir skala 0–100
                        akan muncul setelah seluruh jawaban esai dinilai.
                      </p>
                    </div>
                  </div>
                </div>
              )
            ) : (
              <div className="rounded-2xl border border-navy-900/15 bg-navy-50 p-5 text-xs text-navy-900">
                Jawaban ujian Anda telah tersimpan dengan aman di server PKBM.
                Sesuai kebijakan Tutor pada ujian ini, rincian nilai dan kunci
                pembahasan tidak ditampilkan secara langsung.
              </div>
            )}
          </div>
        </section>

        {/* Per-Question Review ONLY when exam.showScore is true */}
        {exam.showScore && (
          <section className="space-y-4">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Ulasan Jawaban & Pembahasan
            </h2>

            {exam.questions.map((eq, idx) => {
              const q = eq.question;
              const ans = answerByQuestionId.get(q.id);
              const options = safeParseJson<ChoiceOption[]>(q.optionsJson, []);

              const isEssay = q.type === "ESAI";
              const isEssayPending =
                isEssay &&
                (ans?.earnedPoints === null || ans?.earnedPoints === undefined);

              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-lg bg-navy-900 px-2.5 py-1 font-display font-extrabold text-white">
                        Soal {idx + 1}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                        {formatQuestionTypeLabel(q.type)}
                      </span>
                    </div>

                    {isEssayPending ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                        <Hourglass className="h-3.5 w-3.5" />
                        Menunggu Koreksi Tutor (Maks {q.points} poin)
                      </span>
                    ) : isEssay ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Skor Esai: {ans?.earnedPoints ?? 0} / {q.points} poin
                      </span>
                    ) : ans?.isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Benar (+{ans.earnedPoints ?? q.points} / {q.points}{" "}
                        poin)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                        <XCircle className="h-3.5 w-3.5" />
                        Belum Tepat ({ans?.earnedPoints ?? 0} / {q.points} poin)
                      </span>
                    )}
                  </div>

                  <p className="mt-3 whitespace-pre-line text-sm font-medium text-slate-900">
                    {q.prompt}
                  </p>

                  {/* Review details by question type */}
                  {(q.type === "PG" || q.type === "PG_KOMPLEKS") && (
                    <div className="mt-4 space-y-2">
                      {options.map((opt) => {
                        const studentKeys =
                          q.type === "PG"
                            ? [
                                String(
                                  safeParseJson<string>(ans?.answerJson, ""),
                                )
                                  .trim()
                                  .toUpperCase(),
                              ].filter(Boolean)
                            : safeParseJson<string[]>(ans?.answerJson, []).map(
                                (k) => String(k).trim().toUpperCase(),
                              );

                        const correctKeys =
                          q.type === "PG"
                            ? [
                                String(
                                  safeParseJson<string>(
                                    q.correctAnswerJson,
                                    "",
                                  ),
                                )
                                  .trim()
                                  .toUpperCase(),
                              ].filter(Boolean)
                            : safeParseJson<string[]>(
                                q.correctAnswerJson,
                                [],
                              ).map((k) => String(k).trim().toUpperCase());

                        const picked = studentKeys.includes(
                          opt.key.toUpperCase(),
                        );
                        const isRightKey = correctKeys.includes(
                          opt.key.toUpperCase(),
                        );

                        return (
                          <div
                            key={opt.key}
                            className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                              isRightKey
                                ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
                                : picked
                                  ? "border-red-300 bg-red-50/70 text-red-950"
                                  : "border-slate-200 bg-slate-50/50 text-slate-700"
                            }`}
                          >
                            <span>
                              <strong className="mr-1.5">{opt.key}.</strong>
                              {opt.text}
                            </span>
                            <span className="shrink-0 font-bold">
                              {picked && isRightKey && "Pilihan Anda ✓"}
                              {picked && !isRightKey && "Pilihan Anda ✕"}
                              {!picked && isRightKey && "Kunci Jawaban"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "ISIAN_SINGKAT" && (
                    <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="font-bold text-slate-500">
                          Jawaban Anda:
                        </p>
                        <p className="mt-1 font-semibold text-slate-900">
                          {ans?.answerJson
                            ? String(
                                safeParseJson<string>(
                                  ans.answerJson,
                                  ans.answerJson,
                                ),
                              )
                            : "(Tidak dijawab)"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                        <p className="font-bold text-emerald-800">
                          Kunci Jawaban Diterima:
                        </p>
                        <p className="mt-1 font-semibold text-emerald-950">
                          {String(
                            safeParseJson<string>(
                              q.correctAnswerJson,
                              q.correctAnswerJson,
                            ),
                          )
                            .split("|")
                            .join(" / ")}
                        </p>
                      </div>
                    </div>
                  )}

                  {q.type === "ESAI" && (
                    <div className="mt-4 space-y-2.5 text-xs">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <p className="font-bold text-slate-600">
                          Jawaban Esai Anda:
                        </p>
                        <p className="mt-1 whitespace-pre-line text-slate-900">
                          {ans?.answerJson
                            ? String(
                                safeParseJson<string>(
                                  ans.answerJson,
                                  ans.answerJson,
                                ),
                              )
                            : "(Tidak dijawab)"}
                        </p>
                      </div>

                      {ans?.tutorFeedback && (
                        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-teal-950">
                          <p className="flex items-center gap-1.5 font-bold text-teal-800">
                            <MessageSquareQuote className="h-3.5 w-3.5" />
                            Umpan Balik Tutor:
                          </p>
                          <p className="mt-1 whitespace-pre-line">
                            {ans.tutorFeedback}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {q.explanation && (
                    <div className="mt-3 rounded-xl border border-navy-900/15 bg-navy-50 p-3.5 text-xs text-navy-900">
                      <p className="font-bold">Pembahasan:</p>
                      <p className="mt-1 whitespace-pre-line">
                        {q.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // CASE B: Attempt IN_PROGRESS -> Active CBT Exam Room
  // SECURITY: Strip correctAnswerJson & explanation completely!
  // ---------------------------------------------------------------------------
  const initialRemainingSeconds = computeRemainingSeconds({
    startedAt: attempt.startedAt,
    durationMinutes: exam.durationMinutes,
    extraMinutes: attempt.extraMinutes,
    examEndAt: exam.endAt,
  });

  const orderedExamQuestions = exam.shuffleQuestions
    ? seededShuffle(exam.questions, attempt.id)
    : exam.questions;

  const safeQuestions: SafeCbtQuestion[] = orderedExamQuestions.map((eq) => {
    const q = eq.question;
    const rawOptions = safeParseJson<ChoiceOption[]>(q.optionsJson, []);
    const isChoice = q.type === "PG" || q.type === "PG_KOMPLEKS";
    const finalOptions =
      isChoice && exam.shuffleOptions
        ? seededShuffle(rawOptions, `${attempt.id}:${q.id}`)
        : rawOptions;

    return {
      id: q.id,
      type: q.type as QuestionType,
      prompt: q.prompt,
      points: q.points,
      options: finalOptions,
    };
  });

  const initialAnswers: Record<string, InitialAnswerEntry> = {};
  for (const ans of attempt.answers) {
    initialAnswers[ans.questionId] = {
      answer: ans.answerJson ? safeParseJson<unknown>(ans.answerJson, null) : null,
      isDoubtful: ans.isDoubtful,
      updatedAtMs: ans.updatedAt.getTime(),
    };
  }

  return (
    <CbtExamRoom
      examId={exam.id}
      attemptId={attempt.id}
      examTitle={exam.title}
      subjectName={exam.teachingAssignment.subject.name}
      categoryLabel={categoryLabel}
      initialRemainingSeconds={initialRemainingSeconds}
      maxTabSwitches={exam.maxTabSwitches}
      initialTabSwitchCount={attempt.tabSwitchCount}
      questions={safeQuestions}
      initialAnswers={initialAnswers}
    />
  );
}
