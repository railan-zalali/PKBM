/**
 * Core CBT Engine — Standar AKM & UPK Pendidikan Kesetaraan (PRD §5.2C)
 * Supports: PG, PG_KOMPLEKS, ISIAN_SINGKAT, ESAI
 */

export type QuestionType = "PG" | "PG_KOMPLEKS" | "ISIAN_SINGKAT" | "ESAI";

export interface ChoiceOption {
  key: string;
  text: string;
}

export interface GradableQuestion {
  id: string;
  type: QuestionType | string;
  points: number;
  correctAnswerJson: string;
}

export interface GradeResult {
  isObjective: boolean;
  isCorrect: boolean | null;
  earnedPoints: number | null;
}

/**
 * Deterministic PRNG (Mulberry32) from string seed so question & option
 * shuffling is unique per student attemptId yet stable across page refreshes.
 */
function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  let state = hashSeed(seed) || 1;
  const nextRand = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeShortText(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.,;!?]+$/g, "");
}

/**
 * Grades objective AKM questions (`PG`, `PG_KOMPLEKS`, `ISIAN_SINGKAT`).
 * For `ESAI`, returns `isObjective: false` with `earnedPoints: null` (awaits Tutor grading).
 */
export function gradeQuestionAnswer(
  question: GradableQuestion,
  answerJson: string | null | undefined,
): GradeResult {
  if (question.type === "ESAI") {
    return { isObjective: false, isCorrect: null, earnedPoints: null };
  }

  if (!answerJson) {
    return { isObjective: true, isCorrect: false, earnedPoints: 0 };
  }

  if (question.type === "PG") {
    const expected = String(safeParseJson<string>(question.correctAnswerJson, "")).trim().toUpperCase();
    const actual = String(safeParseJson<string>(answerJson, "")).trim().toUpperCase();
    const ok = Boolean(expected) && actual === expected;
    return {
      isObjective: true,
      isCorrect: ok,
      earnedPoints: ok ? question.points : 0,
    };
  }

  if (question.type === "PG_KOMPLEKS") {
    const expectedArr = safeParseJson<string[]>(question.correctAnswerJson, [])
      .map((s) => String(s).trim().toUpperCase())
      .filter(Boolean);
    const actualRaw = safeParseJson<unknown>(answerJson, []);
    const actualArr = Array.isArray(actualRaw)
      ? actualRaw.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
      : [];

    const expectedSet = new Set(expectedArr);
    const actualSet = new Set(actualArr);
    const ok =
      expectedSet.size > 0 &&
      expectedSet.size === actualSet.size &&
      [...expectedSet].every((k) => actualSet.has(k));

    return {
      isObjective: true,
      isCorrect: ok,
      earnedPoints: ok ? question.points : 0,
    };
  }

  if (question.type === "ISIAN_SINGKAT") {
    const rawKey = safeParseJson<string>(
      question.correctAnswerJson,
      question.correctAnswerJson,
    );
    const acceptedVariants = String(rawKey)
      .split("|")
      .map(normalizeShortText)
      .filter(Boolean);
    const actualVal = normalizeShortText(
      String(safeParseJson<string>(answerJson, answerJson)),
    );
    const ok =
      acceptedVariants.length > 0 &&
      Boolean(actualVal) &&
      acceptedVariants.includes(actualVal);

    return {
      isObjective: true,
      isCorrect: ok,
      earnedPoints: ok ? question.points : 0,
    };
  }

  return { isObjective: true, isCorrect: false, earnedPoints: 0 };
}

export interface ComputedAttemptTotals {
  autoScore: number;
  manualScore: number;
  maxTotalPoints: number;
  finalScore: number | null;
  status: "SUBMITTED" | "GRADED";
  gradedAnswers: Array<{
    questionId: string;
    isCorrect: boolean | null;
    earnedPoints: number | null;
  }>;
}

/**
 * Computes autoScore (objective items), manualScore (graded essays),
 * maxTotalPoints, and normalized 0-100 finalScore.
 * If at least one ESAI question has not yet been graded (`earnedPoints == null`),
 * status remains `SUBMITTED` and `finalScore` reflects current provisional or null until graded.
 */
export function evaluateExamAttempt(
  questions: GradableQuestion[],
  answersByQuestionId: Map<
    string,
    { answerJson?: string | null; earnedPoints?: number | null }
  >,
): ComputedAttemptTotals {
  let autoScore = 0;
  let manualScore = 0;
  let maxTotalPoints = 0;
  let hasUngradedEssay = false;
  const gradedAnswers: ComputedAttemptTotals["gradedAnswers"] = [];

  for (const q of questions) {
    maxTotalPoints += q.points;
    const ans = answersByQuestionId.get(q.id);

    if (q.type === "ESAI") {
      const manualPts = ans?.earnedPoints;
      if (manualPts === null || manualPts === undefined) {
        hasUngradedEssay = true;
        gradedAnswers.push({
          questionId: q.id,
          isCorrect: null,
          earnedPoints: null,
        });
      } else {
        const clamped = Math.max(0, Math.min(q.points, Number(manualPts)));
        manualScore += clamped;
        gradedAnswers.push({
          questionId: q.id,
          isCorrect: clamped > 0,
          earnedPoints: clamped,
        });
      }
    } else {
      const res = gradeQuestionAnswer(q, ans?.answerJson);
      const pts = res.earnedPoints ?? 0;
      autoScore += pts;
      gradedAnswers.push({
        questionId: q.id,
        isCorrect: res.isCorrect,
        earnedPoints: pts,
      });
    }
  }

  const totalEarned = autoScore + manualScore;
  const normalized =
    maxTotalPoints > 0
      ? Math.round(((totalEarned / maxTotalPoints) * 100) * 10) / 10
      : 0;

  return {
    autoScore,
    manualScore,
    maxTotalPoints,
    finalScore: hasUngradedEssay ? null : normalized,
    status: hasUngradedEssay ? "SUBMITTED" : "GRADED",
    gradedAnswers,
  };
}

/**
 * Server-authoritative remaining seconds calculation (PRD §5.2C).
 * Refreshing the browser never resets `startedAt`.
 */
export function computeRemainingSeconds(params: {
  startedAt: Date | string;
  durationMinutes: number;
  extraMinutes?: number;
  examEndAt?: Date | string;
  now?: Date;
}): number {
  const nowMs = (params.now ?? new Date()).getTime();
  const startMs = new Date(params.startedAt).getTime();
  const totalDurationMs =
    (params.durationMinutes + (params.extraMinutes ?? 0)) * 60 * 1000;
  let deadlineMs = startMs + totalDurationMs;

  if (params.examEndAt) {
    const hardEndMs = new Date(params.examEndAt).getTime();
    // If extraMinutes > 0 was granted by Tutor/Admin, allow extending past hardEndMs
    if (!params.extraMinutes || params.extraMinutes <= 0) {
      deadlineMs = Math.min(deadlineMs, hardEndMs);
    }
  }

  return Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
}

export function normalizeAndValidateQuestionPayload(input: {
  type: QuestionType;
  options?: ChoiceOption[];
  correctAnswer: string | string[];
}):
  | { ok: true; optionsJson: string | null; correctAnswerJson: string }
  | { ok: false; error: string } {
  const { type, options, correctAnswer } = input;

  if (type === "PG" || type === "PG_KOMPLEKS") {
    const cleanedOptions = (options ?? [])
      .map((opt) => ({
        key: opt.key.trim().toUpperCase(),
        text: opt.text.trim(),
      }))
      .filter((opt) => opt.key.length > 0 && opt.text.length > 0);

    if (cleanedOptions.length < 2) {
      return {
        ok: false,
        error: "Soal Pilihan Ganda memerlukan minimal 2 opsi jawaban.",
      };
    }

    const keySet = new Set<string>();
    for (const opt of cleanedOptions) {
      if (keySet.has(opt.key)) {
        return {
          ok: false,
          error: `Kode opsi "${opt.key}" duplikat.`,
        };
      }
      keySet.add(opt.key);
    }

    if (type === "PG") {
      if (typeof correctAnswer !== "string") {
        return {
          ok: false,
          error: "Kunci jawaban Pilihan Ganda harus berupa 1 kode opsi (misal: A).",
        };
      }
      const key = correctAnswer.trim().toUpperCase();
      if (!key || !keySet.has(key)) {
        return {
          ok: false,
          error: "Kunci jawaban Pilihan Ganda harus sesuai dengan salah satu opsi.",
        };
      }
      return {
        ok: true,
        optionsJson: JSON.stringify(cleanedOptions),
        correctAnswerJson: JSON.stringify(key),
      };
    }

    const rawArr = Array.isArray(correctAnswer)
      ? correctAnswer
      : typeof correctAnswer === "string" && correctAnswer.trim()
        ? correctAnswer.split(",")
        : [];
    const normalizedKeys = Array.from(
      new Set(rawArr.map((k) => k.trim().toUpperCase()).filter(Boolean)),
    );

    if (normalizedKeys.length < 1) {
      return {
        ok: false,
        error: "Pilih minimal 1 kunci jawaban benar untuk Pilihan Ganda Kompleks.",
      };
    }

    for (const k of normalizedKeys) {
      if (!keySet.has(k)) {
        return {
          ok: false,
          error: `Kunci jawaban "${k}" tidak ditemukan pada daftar opsi.`,
        };
      }
    }

    return {
      ok: true,
      optionsJson: JSON.stringify(cleanedOptions),
      correctAnswerJson: JSON.stringify(normalizedKeys),
    };
  }

  if (type === "ISIAN_SINGKAT") {
    if (typeof correctAnswer !== "string") {
      return {
        ok: false,
        error: "Kunci jawaban Isian Singkat harus berupa teks.",
      };
    }
    const variants = correctAnswer
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    if (variants.length < 1) {
      return {
        ok: false,
        error: "Masukkan minimal 1 variasi kunci jawaban Isian Singkat.",
      };
    }
    return {
      ok: true,
      optionsJson: null,
      correctAnswerJson: JSON.stringify(variants.join("|")),
    };
  }

  if (typeof correctAnswer !== "string" || correctAnswer.trim().length < 3) {
    return {
      ok: false,
      error: "Rubrik penilaian / acuan jawaban Esai minimal 3 karakter.",
    };
  }

  return {
    ok: true,
    optionsJson: null,
    correctAnswerJson: JSON.stringify(correctAnswer.trim()),
  };
}
