/**
 * E2E over real HTTP (needs `next dev -p 3100` + seeded DB): `npx tsx scripts/e2e-lms.ts`
 * Covers Sprint 3-4: attendance check-in, task submit+grade, CBT start/save/violation/submit/essay grading.
 */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.E2E_BASE ?? "http://localhost:3100";
const prisma = new PrismaClient();

async function login(email: string) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "pkbm123" }),
  });
  assert.equal(res.status, 200, `login ${email}`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return async (path: string, body?: unknown, method = "POST") => {
    const r = await fetch(`${BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, json: (await r.json().catch(() => ({}))) as any };
  };
}

async function main() {
  const siswa = await login("siswa@pkbm.id");
  const tutor = await login("tutor@pkbm.id");
  const student = await prisma.studentProfile.findFirstOrThrow({ where: { user: { email: "siswa@pkbm.id" } } });

  // clean previous e2e state
  await prisma.examAttempt.deleteMany({ where: { studentId: student.id } });
  await prisma.assignmentSubmission.updateMany({
    where: { studentId: student.id, assignmentId: "asg-pc-bin-1" },
    data: { score: null, feedback: null, gradedAt: null },
  });
  await prisma.attendance.deleteMany({ where: { studentId: student.id, sessionId: "sess-pc-p5-1" } });

  // 1. Attendance: wrong code rejected, right code accepted, repeat is idempotent
  let r = await siswa("/api/siswa/attendance/checkin", { code: "SALAH1" });
  assert.ok(r.status >= 400, "wrong attendance code must fail");
  r = await siswa("/api/siswa/attendance/checkin", { code: "p5desain" });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  r = await siswa("/api/siswa/attendance/checkin", { code: "P5DESAIN" });
  assert.equal(r.json.alreadyCheckedIn, true);

  // expired code rejected
  await prisma.classSession.update({ where: { id: "sess-pc-p5-1" }, data: { codeExpiresAt: new Date(Date.now() - 60_000) } });
  await prisma.attendance.deleteMany({ where: { studentId: student.id, sessionId: "sess-pc-p5-1" } });
  r = await siswa("/api/siswa/attendance/checkin", { code: "P5DESAIN" });
  assert.equal(r.status, 400, "expired code must be rejected");
  await prisma.classSession.update({ where: { id: "sess-pc-p5-1" }, data: { codeExpiresAt: new Date("2027-01-15T23:59:00+07:00") } });

  // 2. CBT with token: wrong token rejected
  r = await siswa("/api/siswa/cbt/exam-pc-bin-upk1/start", { token: "NGAWUR" });
  assert.equal(r.status, 400, "wrong exam token must be rejected");
  r = await siswa("/api/siswa/cbt/exam-pc-bin-upk1/start", { token: "upk2026" });
  assert.equal(r.status, 200, JSON.stringify(r.json));

  // 3. Save answers (batch), then one tab violation
  const ok = await siswa("/api/siswa/cbt/exam-pc-bin-upk1/save", {
    items: [
      { questionId: "qb-pc-bin-pg-1", answer: "A" },
      { questionId: "qb-pc-bin-pgk-2", answer: ["C", "A"], isDoubtful: true },
    ],
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  r = await siswa("/api/siswa/cbt/exam-pc-bin-upk1/violation", {});
  assert.equal(r.json.tabSwitchCount, 1);
  assert.equal(r.json.autoSubmitted, false);

  // 4. Submit with unsynced answers -> essay pending => SUBMITTED, auto score 70
  r = await siswa("/api/siswa/cbt/exam-pc-bin-upk1/submit", {
    items: [
      { questionId: "qb-pc-bin-isian-3", answer: "CV" },
      { questionId: "qb-pc-bin-esai-4", answer: "Atas perhatian Bapak/Ibu, saya mengucapkan terima kasih." },
    ],
  });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  let attempt = await prisma.examAttempt.findFirstOrThrow({ where: { studentId: student.id, examId: "exam-pc-bin-upk1" } });
  assert.equal(attempt.status, "SUBMITTED");
  assert.equal(attempt.autoScore, 70);

  // saving after submit must be refused
  r = await siswa("/api/siswa/cbt/exam-pc-bin-upk1/save", { items: [{ questionId: "qb-pc-bin-pg-1", answer: "B" }] });
  assert.ok(r.status >= 400, "save after submit must fail");

  // 5. Tutor grades essay -> GRADED with normalized final score
  r = await tutor(`/api/tutor/cbt/attempts/${attempt.id}`, {
    action: "gradeEssays",
    grades: [{ questionId: "qb-pc-bin-esai-4", earnedPoints: 24, tutorFeedback: "Bagus" }],
  }, "PATCH");
  assert.equal(r.status, 200, JSON.stringify(r.json));
  attempt = await prisma.examAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
  assert.equal(attempt.status, "GRADED");
  assert.equal(attempt.finalScore, 94);

  // 6. Students cannot call tutor APIs
  r = await siswa(`/api/tutor/cbt/attempts/${attempt.id}`, { action: "resetAttempt" }, "PATCH");
  assert.equal(r.status, 403, "student must not reset attempts");

  // 7. Tab-switch limit auto-submits (kuis exam, max 3)
  await siswa("/api/siswa/cbt/exam-pc-bin-kuis1/start", {});
  await siswa("/api/siswa/cbt/exam-pc-bin-kuis1/violation", {});
  await siswa("/api/siswa/cbt/exam-pc-bin-kuis1/violation", {});
  r = await siswa("/api/siswa/cbt/exam-pc-bin-kuis1/violation", {});
  assert.equal(r.json.autoSubmitted, true, "3rd tab switch must auto-submit");

  // 8. Task submission by student, graded by tutor, student cannot resubmit after grading
  const fd = new FormData();
  fd.append("assignmentId", "asg-pc-bin-1");
  fd.append("answerText", "Revisi surat lamaran");
  const cookieRes = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "siswa@pkbm.id", password: "pkbm123" }) });
  const cookie = cookieRes.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const sub = await fetch(`${BASE}/api/siswa/submissions`, { method: "POST", headers: { Cookie: cookie }, body: fd });
  assert.equal(sub.status, 201);
  const submission = await prisma.assignmentSubmission.findFirstOrThrow({ where: { assignmentId: "asg-pc-bin-1", studentId: student.id } });
  r = await tutor("/api/tutor/assignments/grade", { submissionId: submission.id, score: 150 });
  assert.equal(r.status, 400, "score above max must be rejected");
  r = await tutor("/api/tutor/assignments/grade", { submissionId: submission.id, score: 88, feedback: "Baik" });
  assert.equal(r.status, 200);
  const re = await fetch(`${BASE}/api/siswa/submissions`, { method: "POST", headers: { Cookie: cookie }, body: fd });
  assert.equal(re.status, 400, "graded task is locked");

  // 9. PRD §5.2B: module can be marked done only after it was opened
  await prisma.moduleProgress.deleteMany({ where: { studentId: student.id, moduleId: "mod-pc-bin-2" } });
  await prisma.moduleView.deleteMany({ where: { studentId: student.id, moduleId: "mod-pc-bin-2" } });
  r = await siswa("/api/siswa/modules/mod-pc-bin-2/toggle");
  assert.equal(r.status, 409, "completion before opening must be refused");
  r = await siswa("/api/siswa/modules/mod-pc-bin-2/view");
  assert.equal(r.status, 200);
  r = await siswa("/api/siswa/modules/mod-pc-bin-2/toggle");
  assert.equal(r.json.completed, true, "completion allowed after opening");
  const foreignTa = await prisma.teachingAssignment.findFirstOrThrow({ where: { classroomId: "rombel-b-8a" } });
  await prisma.learningModule.upsert({
    where: { id: "mod-e2e-foreign" },
    update: {},
    create: { id: "mod-e2e-foreign", teachingAssignmentId: foreignTa.id, title: "E2E asing", summary: "x", content: "x" },
  });
  r = await siswa("/api/siswa/modules/mod-e2e-foreign/view");
  assert.equal(r.status, 404, "module of another classroom is not viewable (IDOR)");
  r = await siswa("/api/siswa/modules/mod-e2e-foreign/toggle");
  assert.equal(r.status, 404, "module of another classroom cannot be completed (IDOR)");
  await prisma.learningModule.delete({ where: { id: "mod-e2e-foreign" } });

  console.log("E2E LMS PASSED");
}

main()
  .catch((e) => { console.error("E2E FAILED:", e); process.exit(1); })
  .finally(() => prisma.$disconnect());
