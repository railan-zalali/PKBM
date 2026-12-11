import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateId, formatRupiah } from "@/lib/skk";
import { PdfCanvas } from "@/lib/pdf";
import { buildXlsxBuffer } from "@/lib/xlsx";

export async function GET(request: Request) {
  const session = await getSession();
  if (
    !session ||
    (session.role !== "KEPALA_PKBM" && session.role !== "ADMIN")
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const report = (searchParams.get("report") ?? "akreditasi").toLowerCase();
  const format = (searchParams.get("format") ?? "pdf").toLowerCase();

  const [
    institution,
    programs,
    tutors,
    students,
    moduleCount,
    sessionCount,
    p5TaskCount,
    examCount,
    validDocCount,
    invoices,
  ] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.program.findMany({
      include: { _count: { select: { classrooms: true, subjects: true } } },
    }),
    prisma.tutorProfile.findMany({ include: { user: true } }),
    prisma.studentProfile.findMany({ include: { user: true } }),
    prisma.learningModule.count({ where: { isPublished: true } }),
    prisma.classSession.count(),
    prisma.assignment.count({ where: { type: "PROJEK_P5" } }),
    prisma.exam.count({ where: { isPublished: true } }),
    prisma.digitalDocument.count({ where: { status: "VALID" } }),
    prisma.invoice.findMany({
      include: { student: { include: { user: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const instName = institution?.name ?? "PKBM Tunas Mandiri";
  const npsn = institution?.npsn ?? "P9984210";

  if (report === "keuangan") {
    const paidSum = invoices
      .filter((i) => i.status === "PAID")
      .reduce((s, i) => s + i.amount, 0);
    const unpaidSum = invoices
      .filter((i) => i.status === "UNPAID" || i.status === "WAITING_VERIFICATION")
      .reduce((s, i) => s + i.amount, 0);
    const bopCount = students.filter((s) => s.fundingType === "BOP_GRATIS").length;

    if (format === "xlsx") {
      const buf = buildXlsxBuffer(
        "Ringkasan Kas PKBM",
        ["Warga Belajar", "NISN", "Jalur", "Tagihan", "Periode", "Nominal", "Status"],
        invoices.map((i) => [
          i.student.user.name,
          i.student.nisn,
          i.student.fundingType,
          i.title,
          i.period,
          i.amount,
          i.status,
        ]),
      );
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition":
            'attachment; filename="Laporan-Eksekutif-Keuangan-PKBM.xlsx"',
        },
      });
    }

    const pdf = new PdfCanvas();
    pdf.rect(40, 35, 515, 56, { fillRgb: [0.118, 0.227, 0.541] });
    pdf.text(`LAPORAN EKSEKUTIF KEUANGAN - ${instName.toUpperCase()}`, 54, 48, {
      font: "F2",
      size: 13,
      rgb: [1, 1, 1],
    });
    pdf.text(`NPSN ${npsn} | Dicetak: ${formatDateId(new Date())}`, 54, 68, {
      size: 9,
      rgb: [0.85, 0.92, 1],
    });

    let y = 115;
    pdf.text(`Total Penerimaan SPP Terverifikasi : ${formatRupiah(paidSum)}`, 45, y, {
      font: "F2",
      size: 11,
    });
    pdf.text(`Total Tagihan Belum Lunas          : ${formatRupiah(unpaidSum)}`, 45, y + 18, {
      size: 10.5,
    });
    pdf.text(
      `Penerima Manfaat Subsidi BOP       : ${bopCount} Warga Belajar (Bebas Biaya)`,
      45,
      y + 36,
      { size: 10.5 },
    );
    y += 66;

    function renderInvoiceTableHeader(topY: number): number {
      pdf.rect(40, topY, 515, 20, { fillRgb: [0.059, 0.463, 0.431] });
      pdf.text("Warga Belajar", 48, topY + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
      pdf.text("Tagihan", 190, topY + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
      pdf.text("Nominal", 385, topY + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
      pdf.text("Status", 475, topY + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
      return topY + 22;
    }

    y = renderInvoiceTableHeader(y);

    for (const inv of invoices) {
      if (y > 795) {
        pdf.addPage();
        y = renderInvoiceTableHeader(45);
      }
      pdf.text(inv.student.user.name.slice(0, 24), 48, y + 3, { size: 8.5 });
      pdf.text(inv.title.slice(0, 34), 190, y + 3, { size: 8.5 });
      pdf.text(formatRupiah(inv.amount), 385, y + 3, { font: "F3", size: 8 });
      pdf.text(inv.status, 475, y + 3, { font: "F2", size: 8 });
      y += 18;
    }

    const buf = pdf.toBuffer("Laporan Eksekutif Keuangan PKBM");
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          'inline; filename="Laporan-Eksekutif-Keuangan-PKBM.pdf"',
      },
    });
  }

  // Default: Laporan Mutu & Kesiapan Akreditasi BAN-PDM
  const tutorWithNuptk = tutors.filter((t) => Boolean(t.nuptk)).length;
  const dapodikReady = students.filter(
    (s) => /^\d{16}$/.test(s.nik) && /^\d{10}$/.test(s.nisn),
  ).length;

  const indicators = [
    [
      "1. Legalitas & Identitas Satuan Pendidikan",
      `NPSN ${npsn}, Akreditasi ${institution?.accreditation ?? "A"}, Izin ${institution?.operationalPermit ?? "-"}`,
      "TERPENUHI",
    ],
    [
      "2. Kualifikasi & Pendataan Pendidik (Tutor)",
      `${tutors.length} Tutor aktif (${tutorWithNuptk} ber-NUPTK, kualifikasi S1 sesuai bidang)`,
      tutors.length > 0 ? "TERPENUHI" : "PERLU TINDAKAN",
    ],
    [
      "3. Struktur Kurikulum Merdeka Kesetaraan",
      programs
        .map((p) => `${p.name}: ${p._count.subjects} Mapel, ${p._count.classrooms} Rombel`)
        .join(" | "),
      "TERPENUHI",
    ],
    [
      "4. Keterlaksanaan Blended Learning & Modul Mandiri",
      `${moduleCount} Modul digital terbit & ${sessionCount} sesi Tatap Muka/Tutorial terekam`,
      moduleCount > 0 ? "TERPENUHI" : "PERLU TINDAKAN",
    ],
    [
      "5. Pemberdayaan & Keterampilan Berbasis P5",
      `${p5TaskCount} Projek P5 vokasi/kewirausahaan terlaksana dengan portofolio`,
      p5TaskCount > 0 ? "TERPENUHI" : "PERLU TINDAKAN",
    ],
    [
      "6. Evaluasi Akademik Standar AKM & CBT",
      `${examCount} Ujian CBT terbit (mendukung PG, PG Kompleks, Isian Singkat, Esai)`,
      examCount > 0 ? "TERPENUHI" : "PERLU TINDAKAN",
    ],
    [
      "7. Kesiapan Data Induk Dapodik (F-PD)",
      `${dapodikReady}/${students.length} Warga Belajar lengkap NIK 16 digit & NISN 10 digit`,
      dapodikReady === students.length ? "TERPENUHI" : "PERLU DILENGKAPI",
    ],
    [
      "8. Akuntabilitas Dokumen & E-Rapor Digital QR",
      `${validDocCount} Dokumen resmi (E-Rapor/Surat) sah dan dapat diverifikasi publik`,
      validDocCount > 0 ? "TERPENUHI" : "PERLU TINDAKAN",
    ],
  ];

  if (format === "xlsx") {
    const buf = buildXlsxBuffer(
      "Kesiapan Akreditasi BAN-PDM",
      ["Indikator Mutu BAN-PDM PKBM", "Bukti & Capaian Sistem", "Status Kesiapan"],
      indicators,
    );
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="Borang-Kesiapan-Akreditasi-BAN-PDM.xlsx"',
      },
    });
  }

  const pdf = new PdfCanvas();
  pdf.rect(40, 35, 515, 62, { fillRgb: [0.118, 0.227, 0.541] });
  pdf.text("LAPORAN MUTU & KESIAPAN AKREDITASI BAN-PDM", 54, 48, {
    font: "F2",
    size: 13.5,
    rgb: [1, 1, 1],
  });
  pdf.text(
    `${instName} (NPSN ${npsn}) | Status Akreditasi: ${institution?.accreditation ?? "A"}`,
    54,
    68,
    { size: 9.5, rgb: [0.85, 0.93, 1] },
  );
  pdf.text(`Tanggal Rekapitulasi: ${formatDateId(new Date())}`, 54, 82, {
    size: 8.5,
    rgb: [0.78, 0.88, 0.98],
  });

  let y = 116;
  for (const [title, evidence, status] of indicators) {
    pdf.rect(40, y, 515, 48, {
      fillRgb: [0.973, 0.98, 0.988],
      strokeRgb: [0.86, 0.9, 0.94],
    });
    pdf.text(title, 50, y + 8, { font: "F2", size: 9.5, rgb: [0.118, 0.227, 0.541] });
    pdf.text(status, 455, y + 8, {
      font: "F2",
      size: 8.5,
      rgb: status === "TERPENUHI" ? [0.08, 0.5, 0.24] : [0.71, 0.33, 0.04],
    });
    pdf.text(evidence.slice(0, 88), 50, y + 26, { size: 8.5 });
    y += 56;
  }

  pdf.text(`Mengetahui, Kepala ${instName}`, 360, y + 12, { size: 9 });
  pdf.text(institution?.principalName ?? "Kepala PKBM", 360, y + 46, {
    font: "F2",
    size: 10,
  });

  const buf = pdf.toBuffer("Laporan Kesiapan Akreditasi BAN-PDM");
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        'inline; filename="Laporan-Kesiapan-Akreditasi-BAN-PDM.pdf"',
    },
  });
}
