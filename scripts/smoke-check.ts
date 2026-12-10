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

  // 5. Seeded database sanity checks (Sprint 1 + Sprint 2 models)
  const prisma = new PrismaClient();
  try {
    const [programs, users, ppdbCount, waveCount, ppdbDocCount, validDoc] =
      await Promise.all([
        prisma.program.findMany(),
        prisma.user.findMany(),
        prisma.ppdbApplication.count(),
        prisma.ppdbWave.count(),
        prisma.ppdbDocument.count(),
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
    assert.equal(validDoc?.status, "VALID", "Sample QR verification document must be VALID");
  } finally {
    await prisma.$disconnect();
  }

  console.log("ALL SMOKE CHECKS PASSED");
}

main().catch((err) => {
  console.error("SMOKE CHECK FAILED:", err);
  process.exit(1);
});
