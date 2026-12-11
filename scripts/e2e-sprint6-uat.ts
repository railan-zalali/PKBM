/**
 * Sprint 6 Security Penetration, PWA & UAT End-to-End Suite over real HTTP:
 * 1. PWA (/manifest.json, /sw.js, /offline) & HTTP Security Headers
 * 2. RBAC Cross-Role Penetration & PII Protection (/api/files, /api/admin, /api/kepala)
 * 3. Brute-Force Login Rate Limiting (HTTP 429 + AuditLog)
 * 4. 5-Page Executive Portal Kepala PKBM + BAN-PDM Accreditation PDF/XLSX Export
 * 5. Self-Profile, Password Change, Dapodik Correction Request & Admin Password Reset + Audit Log
 */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.E2E_BASE ?? "http://localhost:3106";
const prisma = new PrismaClient();

async function login(email: string, password = "pkbm123") {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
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
        headers: r.headers,
        buf: Buffer.from(await r.arrayBuffer()),
      };
    },
  };
}

async function main() {
  // 1. PWA & Security Headers Verification
  const swRes = await fetch(`${BASE}/sw.js`);
  assert.equal(swRes.status, 200, "/sw.js must be served");
  assert.equal(swRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(swRes.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(swRes.headers.get("service-worker-allowed"), "/");
  const swText = await swRes.text();
  assert.ok(
    swText.includes('url.pathname.startsWith("/api/")'),
    "Service worker must never cache private API/PII routes",
  );

  const manifestRes = await fetch(`${BASE}/manifest.json`);
  assert.equal(manifestRes.status, 200);
  const offlineRes = await fetch(`${BASE}/offline`);
  assert.equal(offlineRes.status, 200);

  // 2. Anonymous & Cross-Role Penetration Checks
  for (const protectedPath of ["/admin", "/tutor", "/siswa", "/kepala"]) {
    const anon = await fetch(`${BASE}${protectedPath}`, { redirect: "manual" });
    assert.ok(
      anon.status >= 300 && anon.status < 400,
      `Anonymous access to ${protectedPath} must redirect to /masuk`,
    );
  }

  // Anonymous access to private PII file without signed token must be 403
  const piiDoc = await prisma.ppdbDocument.findFirst();
  if (piiDoc) {
    const anonFile = await fetch(`${BASE}/api/files/${piiDoc.fileKey}`);
    assert.equal(anonFile.status, 403, "Anonymous PII file download must be 403");
  }

  const admin = await login("admin@pkbm.id");
  const kepala = await login("kepala@pkbm.id");
  const tutor = await login("tutor@pkbm.id");
  const siswa = await login("siswa@pkbm.id");

  // Student attempting privilege escalation to Admin / Kepala / Tutor endpoints
  for (const [path, method, payload] of [
    ["/api/admin/pengaturan", "POST", { action: "toggleActive", userId: "x", isActive: false }],
    ["/api/admin/keuangan", "POST", { action: "bulkGenerateSpp", title: "X", period: "2099" }],
    ["/api/admin/dokumen", "POST", { action: "revokeDocument", documentId: "x" }],
    ["/api/kepala/documents/batch", "PATCH", { status: "VALID" }],
    ["/api/tutor/grades", "POST", { teachingAssignmentId: "x", assignmentWeight: 50, examWeight: 50, entries: [] }],
  ] as const) {
    const res = await siswa.json(path, payload, method);
    assert.equal(res.status, 403, `Student must receive 403 on ${path}`);
  }
  assert.equal((await siswa.raw("/api/kepala/export?report=akreditasi&format=pdf")).status, 403);
  assert.equal((await tutor.raw("/api/kepala/export?report=akreditasi&format=pdf")).status, 403);

  // 3. Brute-Force Login Rate Limiting -> HTTP 429 + AuditLog
  const targetEmail = `pentest-${Date.now()}@pkbm.id`;
  let lastStatus = 0;
  for (let i = 0; i < 6; i++) {
    const bad = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.77",
      },
      body: JSON.stringify({ email: targetEmail, password: "wrongpassword" }),
    });
    lastStatus = bad.status;
  }
  assert.equal(lastStatus, 429, "6th rapid wrong password must trigger HTTP 429");

  // 4. Portal Kepala PKBM 5 Pages & Accreditation BAN-PDM PDF/XLSX Exports
  for (const p of [
    "/kepala",
    "/kepala/akademik",
    "/kepala/keuangan",
    "/kepala/approval",
    "/kepala/laporan",
  ]) {
    const page = await kepala.raw(p);
    assert.equal(page.status, 200, `Kepala page ${p} must render 200`);
  }

  const akrPdf = await kepala.raw("/api/kepala/export?report=akreditasi&format=pdf");
  assert.equal(akrPdf.status, 200);
  assert.ok(akrPdf.buf.toString("latin1").startsWith("%PDF-1.4"));

  const akrXlsx = await kepala.raw("/api/kepala/export?report=akreditasi&format=xlsx");
  assert.equal(akrXlsx.status, 200);
  assert.equal(akrXlsx.buf.readUInt32LE(0), 0x04034b50);

  const keuPdf = await kepala.raw("/api/kepala/export?report=keuangan&format=pdf");
  assert.equal(keuPdf.status, 200);
  assert.ok(keuPdf.buf.toString("latin1").startsWith("%PDF-1.4"));

  // 5. Profile, Dapodik Correction Request, Password Change & Admin Reset + Audit Log
  assert.equal((await siswa.raw("/siswa/profil")).status, 200);
  assert.equal((await tutor.raw("/tutor/profil")).status, 200);
  assert.equal((await admin.raw("/admin/pengaturan")).status, 200);

  let r = await siswa.json("/api/account/profile", {
    action: "requestDapodikCorrection",
    message: "UAT: Mohon cek penulisan RT/RW pada alamat KK saya.",
  });
  assert.equal(r.status, 200);

  // Student changes password -> logs in with new password -> Admin resets back to pkbm123
  r = await siswa.json("/api/account/profile", {
    action: "changePassword",
    currentPassword: "wrong-old-password",
    newPassword: "newpassword123",
  });
  assert.equal(r.status, 400, "Wrong current password must be rejected");

  r = await siswa.json("/api/account/profile", {
    action: "changePassword",
    currentPassword: "pkbm123",
    newPassword: "newpassword123",
  });
  assert.equal(r.status, 200);

  // Verify login with new password works
  await login("siswa@pkbm.id", "newpassword123");

  // Admin cannot deactivate own account
  const adminUser = await prisma.user.findUniqueOrThrow({
    where: { email: "admin@pkbm.id" },
  });
  r = await admin.json("/api/admin/pengaturan", {
    action: "toggleActive",
    userId: adminUser.id,
    isActive: false,
  });
  assert.equal(r.status, 400, "Admin must not self-deactivate");

  // Admin resets student password back to pkbm123
  const siswaUser = await prisma.user.findUniqueOrThrow({
    where: { email: "siswa@pkbm.id" },
  });
  r = await admin.json("/api/admin/pengaturan", {
    action: "resetPassword",
    userId: siswaUser.id,
    newPassword: "pkbm123",
  });
  assert.equal(r.status, 200);

  // Verify AuditLog recorded all critical events
  const recordedActions = new Set(
    (
      await prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
      })
    ).map((l) => l.action),
  );
  assert.ok(recordedActions.has("LOGIN_RATE_LIMITED"), "AuditLog has LOGIN_RATE_LIMITED");
  assert.ok(recordedActions.has("PROFILE_CORRECTION_REQ"), "AuditLog has PROFILE_CORRECTION_REQ");
  assert.ok(recordedActions.has("USER_PASSWORD_RESET"), "AuditLog has USER_PASSWORD_RESET");

  // Clean up test audit entries from pentest email so audit list stays clean
  await prisma.auditLog.deleteMany({
    where: { actorName: targetEmail },
  });

  console.log("E2E SPRINT 6 SECURITY & UAT PASSED");
}

main()
  .catch((err) => {
    console.error("E2E SPRINT 6 FAILED:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
