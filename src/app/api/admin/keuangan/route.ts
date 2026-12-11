import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";
import { buildCsvBuffer, buildXlsxBuffer } from "@/lib/xlsx";
import { recordAuditLog } from "@/lib/audit";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("bulkGenerateSpp"),
    title: z.string().trim().min(4, "Judul tagihan minimal 4 karakter"),
    period: z.string().trim().min(3, "Periode wajib diisi (mis. 2027-01)"),
    dueDate: z.string().trim().optional(),
    programCode: z.string().trim().toUpperCase().default("ALL"),
    customAmount: z.coerce.number().int().min(0).optional(),
  }),
  z.object({
    action: z.literal("createSingleInvoice"),
    studentId: z.string().min(1),
    title: z.string().trim().min(4),
    period: z.string().trim().min(3),
    amount: z.coerce.number().int().min(0),
    dueDate: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal("verifyProof"),
    invoiceId: z.string().min(1),
    decision: z.enum(["APPROVE", "REJECT"]),
    rejectionReason: z.string().trim().max(400).optional(),
  }),
  z.object({
    action: z.literal("setFundingType"),
    studentId: z.string().min(1),
    fundingType: z.enum(["BOP_GRATIS", "MANDIRI_BERBAYAR"]),
    waiveUnpaid: z.boolean().optional().default(true),
  }),
]);

async function generateReceiptNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const paidCount = await prisma.invoice.count({
    where: { receiptNumber: { not: null } },
  });
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  const candidate = `KWT-${year}-${String(paidCount + 1).padStart(4, "0")}-${rand}`;
  const dup = await prisma.invoice.findUnique({
    where: { receiptNumber: candidate },
    select: { id: true },
  });
  if (!dup) return candidate;
  return `KWT-${year}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function GET(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("export")?.toLowerCase() ?? "xlsx";

  const invoices = await prisma.invoice.findMany({
    include: {
      student: {
        include: {
          user: { select: { name: true } },
          enrollments: {
            where: { status: "AKTIF" },
            include: { classroom: { select: { name: true } } },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const headers = [
    "No Kuitansi",
    "Nama Warga Belajar",
    "NISN",
    "Rombel",
    "Jalur Biaya",
    "Judul Tagihan",
    "Periode",
    "Nominal (IDR)",
    "Status",
    "Tanggal Lunas",
    "Diverifikasi Oleh",
  ];

  const rows = invoices.map((inv) => [
    inv.receiptNumber ?? "-",
    inv.student.user.name,
    inv.student.nisn,
    inv.student.enrollments[0]?.classroom.name ?? "-",
    inv.student.fundingType,
    inv.title,
    inv.period,
    inv.amount,
    inv.status,
    inv.paidAt ? inv.paidAt.toISOString().slice(0, 10) : "-",
    inv.verifiedBy ?? "-",
  ]);

  if (format === "csv") {
    const buf = buildCsvBuffer(headers, rows);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="Rekap-Keuangan-SPP-PKBM.csv"',
      },
    });
  }

  const buf = buildXlsxBuffer("Rekap SPP PKBM", headers, rows);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="Rekap-Keuangan-SPP-PKBM.xlsx"',
    },
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireAdminApi();
  if (error) return error;

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data keuangan tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.action === "bulkGenerateSpp") {
    const activeStudents = await prisma.studentProfile.findMany({
      where: { status: "AKTIF" },
      include: {
        enrollments: {
          where: { status: "AKTIF" },
          include: { classroom: { include: { program: true } } },
        },
        invoices: {
          where: { period: data.period },
          select: { id: true },
        },
      },
    });

    let createdCount = 0;
    let skippedBopCount = 0;
    let skippedExistingCount = 0;

    for (const st of activeStudents) {
      const activeRoom = st.enrollments[0]?.classroom;
      const prog = activeRoom?.program;
      if (
        data.programCode !== "ALL" &&
        prog?.code !== data.programCode
      ) {
        continue;
      }
      // PRD §5.2D: BOP_GRATIS students are NEVER billed monthly SPP
      if (st.fundingType === "BOP_GRATIS") {
        skippedBopCount++;
        continue;
      }
      if (st.invoices.length > 0) {
        skippedExistingCount++;
        continue;
      }

      const fee =
        data.customAmount && data.customAmount > 0
          ? data.customAmount
          : prog?.monthlyFee ?? 150000;

      await prisma.invoice.create({
        data: {
          studentId: st.id,
          title: data.title,
          period: data.period,
          amount: fee,
          dueDate: data.dueDate || null,
          status: "UNPAID",
        },
      });
      createdCount++;
    }

    return NextResponse.json({
      ok: true,
      createdCount,
      skippedBopCount,
      skippedExistingCount,
    });
  }

  if (data.action === "createSingleInvoice") {
    const student = await prisma.studentProfile.findUnique({
      where: { id: data.studentId },
      select: { id: true, fundingType: true },
    });
    if (!student) {
      return NextResponse.json(
        { error: "Warga belajar tidak ditemukan." },
        { status: 404 },
      );
    }
    if (student.fundingType === "BOP_GRATIS" && data.amount > 0) {
      return NextResponse.json(
        {
          error:
            "Warga belajar berstatus Subsidi BOP Gratis tidak dapat ditagih SPP berbayar.",
        },
        { status: 400 },
      );
    }

    const invoice = await prisma.invoice.create({
      data: {
        studentId: student.id,
        title: data.title,
        period: data.period,
        amount: student.fundingType === "BOP_GRATIS" ? 0 : data.amount,
        dueDate: data.dueDate || null,
        status: student.fundingType === "BOP_GRATIS" ? "WAIVED_BOP" : "UNPAID",
      },
    });
    return NextResponse.json({ ok: true, invoice }, { status: 201 });
  }

  if (data.action === "verifyProof") {
    const inv = await prisma.invoice.findUnique({
      where: { id: data.invoiceId },
    });
    if (!inv) {
      return NextResponse.json(
        { error: "Tagihan tidak ditemukan." },
        { status: 404 },
      );
    }

    if (data.decision === "APPROVE") {
      const receiptNumber = inv.receiptNumber ?? (await generateReceiptNumber());
      const updated = await prisma.invoice.update({
        where: { id: inv.id },
        data: {
          status: "PAID",
          paidAt: new Date(),
          verifiedBy: session.name,
          receiptNumber,
          rejectionReason: null,
        },
      });
      await recordAuditLog({
        actorId: session.userId,
        actorName: session.name,
        actorRole: session.role,
        action: "PAYMENT_VERIFIED",
        targetType: "Invoice",
        targetId: inv.id,
        summary: `Menyetujui pembayaran "${inv.title}" & menerbitkan kuitansi ${receiptNumber}.`,
      });
      return NextResponse.json({ ok: true, invoice: updated });
    }

    const updated = await prisma.invoice.update({
      where: { id: inv.id },
      data: {
        status: "UNPAID",
        rejectionReason:
          data.rejectionReason ||
          "Bukti pembayaran belum sesuai atau gambar tidak terbaca jelas.",
      },
    });
    return NextResponse.json({ ok: true, invoice: updated });
  }

  // setFundingType
  const student = await prisma.studentProfile.findUnique({
    where: { id: data.studentId },
  });
  if (!student) {
    return NextResponse.json(
      { error: "Warga belajar tidak ditemukan." },
      { status: 404 },
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.studentProfile.update({
      where: { id: student.id },
      data: { fundingType: data.fundingType },
    });
    if (data.fundingType === "BOP_GRATIS" && data.waiveUnpaid) {
      await tx.invoice.updateMany({
        where: { studentId: student.id, status: "UNPAID" },
        data: {
          amount: 0,
          status: "WAIVED_BOP",
          proofNote: "Dibebaskan otomatis karena penetapan Subsidi BOP Kesetaraan.",
        },
      });
    }
  });

  return NextResponse.json({ ok: true });
}
