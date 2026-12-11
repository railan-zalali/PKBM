/**
 * Real HTTP E2E for Sprint 5:
 * Covers SPP/BOP mass billing & transfer proof verification + receipt PDF,
 * Tutor SubjectGrade + Wali Rombel E-Rapor submission, Kepala PKBM QR & batch approval
 * (immutable lock), public /verifikasi/[kode] masking, Student letter requests,
 * and Dapodik .xlsx / .csv exports.
 */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.E2E_BASE ?? "http://localhost:3105";
const prisma = new PrismaClient();

async function login(email: string) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "pkbm123" }),
  });
  assert.equal(res.status, 200, `login ${email}`);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");

  return {
    cookie,
    json: async (path: string, body?: unknown, method = "POST") => {
      const r = await fetch(`${BASE}${path}`, {
        method,
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return {
        status: r.status,
        data: (await r.json().catch(() => ({}))) as Record<string, any>,
      };
    },
    raw: async (path: string) => {
      const r = await fetch(`${BASE}${path}`, {
        headers: { Cookie: cookie },
      });
      return {
        status: r.status,
        contentType: r.headers.get("content-type") ?? "",
        buf: Buffer.from(await r.arrayBuffer()),
      };
    },
  };
}

async function main() {
  const admin = await login("admin@pkbm.id");
  const kepala = await login("kepala@pkbm.id");
  const tutor = await login("tutor@pkbm.id");
  const tutorWaliB = await login("tutor.p5@pkbm.id");
  const siswa = await login("siswa@pkbm.id"); // Dimas (MANDIRI_BERBAYAR)
  const siti = await login("siti@pkbm.id"); // Siti (BOP_GRATIS)

  // Clean previous Sprint 5 E2E artifacts
  await prisma.invoice.deleteMany({ where: { period: "2027-E2E" } });
  await prisma.digitalDocument.deleteMany({
    where: { requestNote: "E2E-SURAT-HRD" },
  });

  // 1. Bulk SPP generation skips BOP_GRATIS and bills MANDIRI_BERBAYAR
  let r = await admin.json("/api/admin/keuangan", {
    action: "bulkGenerateSpp",
    title: "SPP Uji E2E",
    period: "2027-E2E",
    programCode: "ALL",
  });
  assert.equal(r.status, 200);
  assert.ok(r.data.createdCount >= 1, "Mandiri student must be billed");
  assert.ok(r.data.skippedBopCount >= 1, "BOP student must be skipped");

  const sitiE2eInv = await prisma.invoice.findFirst({
    where: { period: "2027-E2E", student: { user: { email: "siti@pkbm.id" } } },
  });
  assert.equal(sitiE2eInv, null, "BOP student must have zero invoice created");

  const dimasInv = await prisma.invoice.findFirstOrThrow({
    where: { period: "2027-E2E", student: { user: { email: "siswa@pkbm.id" } } },
  });

  // Receipt blocked before payment
  let raw = await siswa.raw(`/api/documents/receipt/${dimasInv.id}`);
  assert.equal(raw.status, 404, "Unpaid invoice must not expose receipt PDF");

  // Student uploads payment proof
  const pngBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  const fd = new FormData();
  fd.append("proofNote", "Transfer E2E Bank BJB");
  fd.append("file", new Blob([pngBytes], { type: "image/png" }), "struk.png");
  const uploadRes = await fetch(
    `${BASE}/api/siswa/invoices/${dimasInv.id}/proof`,
    {
      method: "POST",
      headers: { Cookie: siswa.cookie },
      body: fd,
    },
  );
  assert.equal(uploadRes.status, 200, "Proof upload must succeed");

  // Admin approves proof -> Receipt PDF becomes downloadable
  r = await admin.json("/api/admin/keuangan", {
    action: "verifyProof",
    invoiceId: dimasInv.id,
    decision: "APPROVE",
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.invoice.status, "PAID");
  assert.ok(r.data.invoice.receiptNumber?.startsWith("KWT-"));

  raw = await siswa.raw(`/api/documents/receipt/${dimasInv.id}`);
  assert.equal(raw.status, 200);
  assert.ok(raw.contentType.includes("application/pdf"));
  assert.ok(raw.buf.toString("latin1").startsWith("%PDF-1.4"));

  // Other student cannot download Dimas's receipt (IDOR guard)
  raw = await siti.raw(`/api/documents/receipt/${dimasInv.id}`);
  assert.equal(raw.status, 403, "Other student must not access receipt");

  // 2. Tutor SubjectGrade validation & save
  const taCBin = await prisma.teachingAssignment.findFirstOrThrow({
    where: { subject: { code: "PC-BIN" } },
  });
  const dimasProfile = await prisma.studentProfile.findFirstOrThrow({
    where: { user: { email: "siswa@pkbm.id" } },
  });

  r = await tutor.json("/api/tutor/grades", {
    teachingAssignmentId: taCBin.id,
    assignmentWeight: 50,
    examWeight: 60, // invalid sum 110
    entries: [
      {
        studentId: dimasProfile.id,
        assignmentScore: 90,
        examScore: 90,
        competencyNote: "Baik sekali",
      },
    ],
  });
  assert.equal(r.status, 400, "Weights not summing to 100 must be rejected");

  r = await tutor.json("/api/tutor/grades", {
    teachingAssignmentId: taCBin.id,
    assignmentWeight: 40,
    examWeight: 60,
    entries: [
      {
        studentId: dimasProfile.id,
        assignmentScore: 90,
        examScore: 95,
        competencyNote: "Sangat terampil menyusun surat resmi dan analisis teks.",
      },
    ],
  });
  assert.equal(r.status, 200);

  // 3. Wali Rombel submits Siti's E-Rapor -> Kepala approves -> Locks report & enables PDF
  const sitiEnrollment = await prisma.enrollment.findFirstOrThrow({
    where: { student: { user: { email: "siti@pkbm.id" } } },
    include: { reportCard: { include: { digitalDocument: true } } },
  });
  const rapor2Doc = await prisma.digitalDocument.findUniqueOrThrow({
    where: { verifyCode: "TM-2026-RAPOR-002" },
  });

  // Reset Siti's report card to SUBMITTED / PENDING_APPROVAL for repeatable test
  await prisma.digitalDocument.update({
    where: { id: rapor2Doc.id },
    data: { status: "PENDING_APPROVAL", approvedBy: null, approvedAt: null },
  });
  await prisma.reportCard.update({
    where: { enrollmentId: sitiEnrollment.id },
    data: { status: "SUBMITTED" },
  });

  r = await tutorWaliB.json("/api/tutor/wali-rombel", {
    enrollmentId: sitiEnrollment.id,
    waliNotes: "Siti aktif dan tuntas menyelesaikan modul semester ini.",
    p5Notes: "Projek spreadsheet sangat rapi.",
    sickDays: 1,
    permitDays: 0,
    alphaDays: 0,
    promotionDecision: "Lanjut ke Semester Genap",
    submitForApproval: true,
  });
  assert.equal(r.status, 200);

  // Student cannot download PDF before Kepala approval
  raw = await siti.raw("/api/documents/pdf/TM-2026-RAPOR-002");
  assert.equal(raw.status, 403, "Unapproved E-Rapor PDF must be blocked for student");

  // Kepala approves Siti's E-Rapor
  r = await kepala.json(
    `/api/kepala/documents/${rapor2Doc.id}`,
    { status: "VALID" },
    "PATCH",
  );
  assert.equal(r.status, 200);

  // Wali Rombel cannot edit once APPROVED (immutable lock)
  r = await tutorWaliB.json("/api/tutor/wali-rombel", {
    enrollmentId: sitiEnrollment.id,
    waliNotes: "Coba ubah setelah disahkan",
    submitForApproval: false,
  });
  assert.equal(r.status, 400, "Approved E-Rapor must be immutable");

  // Student can now download E-Rapor PDF + QR
  raw = await siti.raw("/api/documents/pdf/TM-2026-RAPOR-002");
  assert.equal(raw.status, 200);
  assert.ok(raw.buf.toString("latin1").startsWith("%PDF-1.4"));

  // Public QR deep-link /verifikasi/TM-2026-RAPOR-002 shows SAH & masked NISN
  const pubVerify = await fetch(`${BASE}/verifikasi/TM-2026-RAPOR-002`);
  const pubHtml = await pubVerify.text();
  assert.equal(pubVerify.status, 200);
  assert.ok(pubHtml.includes("DOKUMEN SAH"), "Public QR page must show SAH");
  assert.ok(
    pubHtml.includes("0109****45") && !pubHtml.includes("0109283745"),
    "Public QR page must mask NISN and never leak full NISN",
  );

  // 4. Student Letter Request -> Admin Forward -> Kepala Batch Approval
  r = await siswa.json("/api/siswa/documents/request", {
    docType: "SURAT_AKTIF",
    requestNote: "E2E-SURAT-HRD",
  });
  assert.equal(r.status, 201);
  const reqDocId = r.data.document.id as string;

  r = await admin.json("/api/admin/dokumen", {
    action: "forwardToKepala",
    documentId: reqDocId,
  });
  assert.equal(r.status, 200);
  const newVerifyCode = r.data.document.verifyCode as string;

  r = await kepala.json(
    "/api/kepala/documents/batch",
    { status: "VALID" },
    "PATCH",
  );
  assert.equal(r.status, 200);
  assert.ok(r.data.approvedCount >= 1);

  raw = await siswa.raw(`/api/documents/pdf/${newVerifyCode}`);
  assert.equal(raw.status, 200);
  assert.ok(raw.buf.toString("latin1").startsWith("%PDF-1.4"));

  // 5. Dapodik Exports (.xlsx & .csv) & RBAC
  raw = await siswa.raw("/api/admin/dapodik/export?type=f-pd&format=xlsx");
  assert.equal(raw.status, 403, "Students must not export Dapodik PII");

  for (const t of ["f-pd", "rombel", "nilai"]) {
    const xlsx = await admin.raw(
      `/api/admin/dapodik/export?type=${t}&format=xlsx`,
    );
    assert.equal(xlsx.status, 200, `Dapodik xlsx ${t}`);
    assert.equal(xlsx.buf.readUInt32LE(0), 0x04034b50, "Valid XLSX ZIP magic");
  }

  const fpdCsv = await kepala.raw(
    "/api/admin/dapodik/export?type=f-pd&format=csv",
  );
  assert.equal(fpdCsv.status, 200, "Kepala PKBM allowed to export Dapodik");
  assert.ok(fpdCsv.buf.toString("utf8").includes("0048129301"));

  // 6. All Sprint 5 UI Pages render 200
  const pageChecks: Array<[typeof admin, string]> = [
    [admin, "/admin/keuangan"],
    [admin, "/admin/dokumen"],
    [admin, "/admin/dapodik"],
    [tutor, "/tutor/nilai"],
    [tutor, "/tutor/wali-rombel"],
    [siswa, "/siswa/rapor"],
    [siswa, "/siswa/keuangan"],
    [siswa, "/siswa/dokumen"],
    [kepala, "/kepala"],
  ];
  for (const [client, path] of pageChecks) {
    const pageRes = await fetch(`${BASE}${path}`, {
      headers: { Cookie: client.cookie },
    });
    assert.equal(pageRes.status, 200, `Render ${path}`);
  }

  // Cleanup temporary E2E records so seeded DB stays tidy
  await prisma.invoice.deleteMany({ where: { period: "2027-E2E" } });
  await prisma.digitalDocument.deleteMany({ where: { id: reqDocId } });

  console.log("E2E SPRINT 5 PASSED");
}

main()
  .catch((err) => {
    console.error("E2E SPRINT 5 FAILED:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
