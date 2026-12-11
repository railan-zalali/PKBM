import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  getRoleHomePath,
} from "../src/lib/auth";
import { calculateTotalSkk, jpToSkk } from "../src/lib/skk";
import {
  savePrivateFile,
  readPrivateFile,
  deletePrivateFile,
  signFileAccessToken,
  verifyFileAccessToken,
} from "../src/lib/storage";
import { toSafeVideoEmbedUrl } from "../src/lib/video";
import {
  evaluateExamAttempt,
  gradeQuestionAnswer,
  computeRemainingSeconds,
  seededShuffle,
} from "../src/lib/cbt";
import { generateQrMatrix, generateQrSvg } from "../src/lib/qr";
import { buildReceiptPdf } from "../src/lib/pdf";
import { buildCsvBuffer, buildXlsxBuffer } from "../src/lib/xlsx";
import { checkRateLimit, resetRateLimitKey } from "../src/lib/rate-limit";

async function main() {
  // 1. Password hashing & timing-safe verification
  const hashed = hashPassword("pkbm123");
  assert.equal(verifyPassword("pkbm123", hashed), true, "Valid password must verify");
  assert.equal(verifyPassword("wrong", hashed), false, "Wrong password must fail");

  // 2. Session token signing, validation & tamper rejection
  const token = signSessionToken({
    userId: "u1",
    email: "admin@pkbm.id",
    name: "Operator",
    role: "ADMIN",
  });
  const payload = verifySessionToken(token);
  assert.ok(payload && payload.role === "ADMIN", "Valid token must decode");
  assert.equal(verifySessionToken(`${token}tampered`), null, "Tampered token must fail");
  assert.equal(getRoleHomePath("WARGA_BELAJAR"), "/siswa");
  assert.equal(getRoleHomePath("KEPALA_PKBM"), "/kepala");

  // 3. SKK Blended Learning calculation rules
  assert.equal(jpToSkk("TATAP_MUKA", 2), 2);
  assert.equal(jpToSkk("TUTORIAL", 2), 1);
  assert.equal(jpToSkk("MANDIRI", 3), 1);
  assert.equal(
    calculateTotalSkk([
      { mode: "TATAP_MUKA", jp: 1 },
      { mode: "TUTORIAL", jp: 2 },
      { mode: "MANDIRI", jp: 3 },
    ]),
    3,
    "1 JP TM + 2 JP Tutorial + 3 JP Mandiri = 3 SKK",
  );

  // 4. Private file storage, signed URL tokens & security guards (UU PDP)
  const sampleBuf = Buffer.from("PKBM-PRIVATE-TEST-BYTES");
  const saved = await savePrivateFile({
    folder: "smoke-test",
    originalName: "kk-test.pdf",
    mimeType: "application/pdf",
    buffer: sampleBuf,
  });
  const readBack = await readPrivateFile(saved.fileKey);
  assert.ok(readBack && readBack.equals(sampleBuf), "Private file must round-trip");

  const fileToken = signFileAccessToken(saved.fileKey, 60);
  assert.equal(
    verifyFileAccessToken(fileToken, saved.fileKey),
    true,
    "Valid signed file token must verify",
  );
  assert.equal(
    verifyFileAccessToken(fileToken, "other/file.pdf"),
    false,
    "Signed token must not authorize a different file key",
  );
  assert.equal(
    verifyFileAccessToken(`${fileToken}x`, saved.fileKey),
    false,
    "Tampered file token must fail",
  );
  assert.equal(
    await readPrivateFile("../../package.json"),
    null,
    "Path traversal outside private storage must be rejected",
  );
  await assert.rejects(
    () =>
      savePrivateFile({
        folder: "smoke-test",
        originalName: "malware.exe",
        mimeType: "application/x-msdownload",
        buffer: sampleBuf,
      }),
    /Format berkas/,
    "Disallowed MIME types must be rejected",
  );
  await deletePrivateFile(saved.fileKey);

  // 5. Safe lazy video URL sanitizer (Sprint 3)
  assert.equal(
    toSafeVideoEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    "YouTube watch URL must convert to youtube-nocookie embed",
  );
  assert.equal(
    toSafeVideoEmbedUrl("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view"),
    "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/preview",
    "Google Drive file URL must convert to preview embed",
  );
  assert.equal(
    toSafeVideoEmbedUrl("https://evil.example.com/embed/123"),
    null,
    "Untrusted video host must be rejected",
  );
  assert.equal(
    toSafeVideoEmbedUrl("javascript:alert(1)"),
    null,
    "Non-http URI must be rejected",
  );

  // 6. CBT engine (Sprint 4): 4 AKM question types, shuffle & server timer
  const qPg = { id: "q1", type: "PG", points: 25, correctAnswerJson: '"A"' };
  const qPgk = { id: "q2", type: "PG_KOMPLEKS", points: 25, correctAnswerJson: '["A","C"]' };
  const qIsi = { id: "q3", type: "ISIAN_SINGKAT", points: 20, correctAnswerJson: '"cv|curriculum vitae"' };
  const qEsai = { id: "q4", type: "ESAI", points: 30, correctAnswerJson: '"rubrik"' };

  assert.equal(gradeQuestionAnswer(qPg, '"A"').isCorrect, true);
  assert.equal(gradeQuestionAnswer(qPg, '"B"').earnedPoints, 0);
  assert.equal(gradeQuestionAnswer(qPgk, '["C","A"]').isCorrect, true, "PG kompleks order-insensitive");
  assert.equal(gradeQuestionAnswer(qPgk, '["A"]').isCorrect, false, "PG kompleks partial is wrong");
  assert.equal(gradeQuestionAnswer(qIsi, '"  Curriculum Vitae. "').isCorrect, true, "Isian normalizes case/space/punct");
  assert.equal(gradeQuestionAnswer(qEsai, '"teks"').earnedPoints, null, "Esai awaits tutor");

  const questions = [qPg, qPgk, qIsi, qEsai];
  const pending = evaluateExamAttempt(
    questions,
    new Map([
      ["q1", { answerJson: '"A"' }],
      ["q2", { answerJson: '["A","C"]' }],
      ["q3", { answerJson: '"cv"' }],
      ["q4", { answerJson: '"jawaban esai"' }],
    ]),
  );
  assert.equal(pending.autoScore, 70);
  assert.equal(pending.status, "SUBMITTED", "Ungraded essay keeps attempt SUBMITTED");
  assert.equal(pending.finalScore, null);

  const graded = evaluateExamAttempt(
    questions,
    new Map([
      ["q1", { answerJson: '"A"' }],
      ["q2", { answerJson: '["A","C"]' }],
      ["q3", { answerJson: '"cv"' }],
      ["q4", { earnedPoints: 30 }],
    ]),
  );
  assert.equal(graded.finalScore, 100);
  assert.equal(graded.status, "GRADED");

  const shuffleA = seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], "attempt-1");
  assert.deepEqual(shuffleA, seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], "attempt-1"), "Shuffle stable per seed");
  assert.deepEqual([...shuffleA].sort(), [1, 2, 3, 4, 5, 6, 7, 8], "Shuffle keeps all items");

  const started = new Date(Date.now() - 10 * 60_000);
  const remaining = computeRemainingSeconds({ startedAt: started, durationMinutes: 60 });
  assert.ok(remaining > 49 * 60 && remaining <= 50 * 60, "Timer derives from server startedAt");
  assert.equal(computeRemainingSeconds({ startedAt: started, durationMinutes: 5 }), 0, "Expired timer is 0");

  // 7. Sprint 5 engines: ISO QR Code, A4 PDF 1.4, and OpenXML .xlsx / UTF-8 BOM .csv
  const qr = generateQrMatrix("https://pkbm.id/verifikasi/TM-2026-AKTIF-001");
  assert.ok(qr.length >= 25 && qr.length === qr[0].length, "QR matrix must be square");
  assert.equal(qr[0][0], true, "Top-left finder corner must be dark");
  assert.equal(qr[0][qr.length - 1], true, "Top-right finder corner must be dark");
  assert.equal(qr[qr.length - 1][0], true, "Bottom-left finder corner must be dark");
  assert.equal(qr[qr.length - 8][8], true, "QR dark module must be set");
  assert.ok(generateQrSvg("TM-2026-AKTIF-001").startsWith("<svg"), "QR SVG must render");

  const pdfBuf = buildReceiptPdf({
    institution: {
      name: "PKBM Tunas Mandiri",
      npsn: "P9984210",
      accreditation: "A",
      accreditationNumber: "SK-142",
      operationalPermit: "421.9",
      principalName: "Drs. Hendra",
      address: "Bandung",
      phone: "022",
      email: "halo@pkbm.id",
    },
    receiptNumber: "KWT-TEST-001",
    studentName: "Dimas Pratama",
    nisn: "0048129301",
    invoiceTitle: "SPP Desember",
    period: "2026-12",
    amountFormatted: "Rp175.000",
    paidAtLabel: "10 Desember 2026",
    verifiedBy: "Operator",
  });
  const pdfStr = pdfBuf.toString("latin1");
  assert.ok(pdfStr.startsWith("%PDF-1.4") && pdfStr.endsWith("%%EOF"), "PDF must have valid header & EOF");

  const xlsxBuf = buildXlsxBuffer(
    "F-PD",
    ["NISN", "NIK"],
    [["0048129301", "3273041205040002"]],
  );
  assert.equal(xlsxBuf.readUInt32LE(0), 0x04034b50, "XLSX must be a valid PKZIP archive");
  assert.ok(
    xlsxBuf.toString("utf8").includes("0048129301") &&
      xlsxBuf.toString("utf8").includes("3273041205040002"),
    "XLSX inlineStr must preserve leading-zero NISN and 16-digit NIK",
  );
  const csvBuf = buildCsvBuffer(["NISN", "Nama"], [["0048129301", "Dimas, Jr."]]);
  assert.ok(
    csvBuf.toString("utf8").startsWith("\uFEFFNISN,Nama\r\n0048129301,\"Dimas, Jr.\""),
    "CSV must include UTF-8 BOM and quote commas",
  );

  // 8. Sprint 6 sliding-window rate limiter
  const rlKey = "smoke:rl-test";
  resetRateLimitKey(rlKey);
  assert.equal(checkRateLimit({ key: rlKey, limit: 2, windowMs: 10_000 }).allowed, true);
  assert.equal(checkRateLimit({ key: rlKey, limit: 2, windowMs: 10_000 }).allowed, true);
  const blocked = checkRateLimit({ key: rlKey, limit: 2, windowMs: 10_000 });
  assert.equal(blocked.allowed, false, "3rd call above limit=2 must be rate-limited");
  assert.ok(blocked.retryAfterSec >= 1);
  resetRateLimitKey(rlKey);

  // 9. Seeded database sanity checks (Sprint 1–6 models)
  const prisma = new PrismaClient();
  try {
    const [
      programs,
      users,
      ppdbCount,
      waveCount,
      ppdbDocCount,
      assignments,
      submissionCount,
      forumThread,
      validDoc,
    ] = await Promise.all([
      prisma.program.findMany(),
      prisma.user.findMany(),
      prisma.ppdbApplication.count(),
      prisma.ppdbWave.count(),
      prisma.ppdbDocument.count(),
      prisma.assignment.findMany(),
      prisma.assignmentSubmission.count(),
      prisma.forumPost.findUnique({
        where: { id: "forum-pc-bin-1" },
        include: { replies: true },
      }),
      prisma.digitalDocument.findUnique({
        where: { verifyCode: "TM-2026-AKTIF-001" },
      }),
    ]);

    assert.ok(programs.some((p) => p.code === "PAKET_B"), "Paket B must exist");
    assert.ok(programs.some((p) => p.code === "PAKET_C"), "Paket C must exist");
    assert.ok(users.length >= 4, "All 4 internal role accounts must exist");
    assert.ok(ppdbCount >= 2, "Sample PPDB records must exist");
    assert.ok(waveCount >= 1, "At least 1 PPDB wave must exist");
    assert.ok(ppdbDocCount >= 3, "Sample private PPDB documents must exist");
    assert.ok(
      assignments.some((a) => a.type === "TUGAS") &&
        assignments.some((a) => a.type === "PROJEK_P5"),
      "Both TUGAS and PROJEK_P5 assignments must exist",
    );
    assert.ok(submissionCount >= 1, "Sample student submission for Quick Grader must exist");
    assert.ok(
      forumThread && forumThread.replies.length >= 1,
      "Sample threaded forum discussion with Tutor reply must exist",
    );
    const examUpk = await prisma.exam.findUnique({
      where: { id: "exam-pc-bin-upk1" },
      include: { questions: { include: { question: true } } },
    });
    assert.ok(
      examUpk && new Set(examUpk.questions.map((q) => q.question.type)).size === 4,
      "Seeded UPK exam must contain all 4 AKM question types",
    );
    assert.equal(validDoc?.status, "VALID", "Sample QR verification document must be VALID");
    const [gradeCount, reportCount, auditCount] = await Promise.all([
      prisma.subjectGrade.count(),
      prisma.reportCard.count(),
      prisma.auditLog.count(),
    ]);
    assert.ok(
      gradeCount >= 2 && reportCount >= 2 && auditCount >= 1,
      "Sprint 5–6 grades, report cards & audit logs must be seeded",
    );
  } finally {
    await prisma.$disconnect();
  }

  console.log("ALL SMOKE CHECKS PASSED");
}

main().catch((err) => {
  console.error("SMOKE CHECK FAILED:", err);
  process.exit(1);
});
