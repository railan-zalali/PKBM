import type { ChoiceOption, QuestionType } from "@/lib/cbt";

export interface TutorSubjectOption {
  id: string;
  code: string;
  name: string;
  phase: string;
}

export interface TutorTeachingClassOption {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  classroomName: string;
  studentCount: number;
}

export interface TutorQuestionItem {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  type: QuestionType;
  difficulty: "MUDAH" | "SEDANG" | "SULIT";
  prompt: string;
  options: ChoiceOption[];
  correctAnswer: string | string[];
  points: number;
  explanation: string | null;
  usedInExamCount: number;
}

export interface TutorExamEssayQuestion {
  id: string;
  orderIndex: number;
  prompt: string;
  points: number;
  rubric: string;
}

export interface TutorAttemptAnswerItem {
  questionId: string;
  questionType: string;
  answerText: string;
  isDoubtful: boolean;
  isCorrect: boolean | null;
  earnedPoints: number | null;
  tutorFeedback: string | null;
}

export interface TutorExamAttemptItem {
  id: string;
  studentName: string;
  studentNisn: string;
  status: "IN_PROGRESS" | "SUBMITTED" | "GRADED" | string;
  startedAtIso: string;
  submittedAtIso: string | null;
  extraMinutes: number;
  tabSwitchCount: number;
  violationTimestamps: string[];
  autoScore: number;
  manualScore: number;
  maxTotalPoints: number;
  finalScore: number | null;
  answers: TutorAttemptAnswerItem[];
}

export interface TutorExamItem {
  id: string;
  teachingAssignmentId: string;
  subjectId: string;
  subjectName: string;
  classroomName: string;
  studentCount: number;
  category: "KUIS_MODUL" | "PTS" | "PAS" | "TRYOUT_UPK" | string;
  title: string;
  description: string;
  durationMinutes: number;
  startAtIso: string;
  endAtIso: string;
  accessToken: string | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  maxTabSwitches: number;
  showScore: boolean;
  isPublished: boolean;
  questionIds: string[];
  totalPoints: number;
  essayQuestions: TutorExamEssayQuestion[];
  attempts: TutorExamAttemptItem[];
}

export type CbtNotice = { type: "ok" | "err"; text: string } | null;

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  PG: "Pilihan Ganda (1 Kunci)",
  PG_KOMPLEKS: "PG Kompleks (Multi-Jawaban AKM)",
  ISIAN_SINGKAT: "Isian Singkat",
  ESAI: "Uraian / Esai",
};

export const QUESTION_TYPE_SHORT: Record<QuestionType, string> = {
  PG: "PG",
  PG_KOMPLEKS: "PG Kompleks",
  ISIAN_SINGKAT: "Isian Singkat",
  ESAI: "Esai",
};

export const EXAM_CATEGORY_LABELS: Record<string, string> = {
  KUIS_MODUL: "Kuis Modul",
  PTS: "PTS (Tengah Semester)",
  PAS: "PAS (Akhir Semester)",
  TRYOUT_UPK: "Tryout / Simulasi UPK",
};

export const DEFAULT_OPTIONS: ChoiceOption[] = [
  { key: "A", text: "" },
  { key: "B", text: "" },
  { key: "C", text: "" },
  { key: "D", text: "" },
];

export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function defaultStartLocal(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  return isoToLocalInput(d.toISOString());
}

export function defaultEndLocal(): string {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  d.setHours(23, 59, 0, 0);
  return isoToLocalInput(d.toISOString());
}

export function formatDateTimeId(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function generateExamToken(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
