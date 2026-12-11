import { generateQrMatrix } from "@/lib/qr";

/**
 * Pure TypeScript PDF 1.4 Generator (A4 portrait 595.28 x 841.89 pt).
 * Generates authentic, print-ready A4 PDFs for E-Rapor Kesetaraan, Surat Keterangan/SKL,
 * and Kuitansi SPP complete with vector QR Codes — zero external npm packages required.
 */

const PAGE_W = 595.28;
const PAGE_H = 841.89;

function sanitizePdfText(input: string): string {
  // Normalize typography characters to WinAnsi-safe ASCII equivalents & escape PDF specials
  return input
    .replace(/[•·]/g, "-")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function wrapText(text: string, maxChars: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      if (current.length + 1 + words[i].length <= maxChars) {
        current += ` ${words[i]}`;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

type FontKey = "F1" | "F2" | "F3"; // F1=Helvetica, F2=Helvetica-Bold, F3=Courier

export class PdfCanvas {
  private pages: string[][] = [[]];

  private ops(): string[] {
    return this.pages[this.pages.length - 1];
  }

  addPage(): void {
    this.pages.push([]);
  }

  rect(
    x: number,
    topY: number,
    w: number,
    h: number,
    opts?: { fillRgb?: [number, number, number]; strokeRgb?: [number, number, number]; lineWidth?: number },
  ): void {
    const pdfY = PAGE_H - topY - h;
    const cmds: string[] = ["q"];
    if (opts?.lineWidth) cmds.push(`${opts.lineWidth.toFixed(2)} w`);
    if (opts?.fillRgb) {
      cmds.push(opts.fillRgb.map((c) => c.toFixed(3)).join(" ") + " rg");
    }
    if (opts?.strokeRgb) {
      cmds.push(opts.strokeRgb.map((c) => c.toFixed(3)).join(" ") + " RG");
    }
    const mode =
      opts?.fillRgb && opts?.strokeRgb ? "B" : opts?.fillRgb ? "f" : "S";
    cmds.push(`${x.toFixed(2)} ${pdfY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${mode}`);
    cmds.push("Q");
    this.ops().push(cmds.join(" "));
  }

  line(
    x1: number,
    topY1: number,
    x2: number,
    topY2: number,
    rgb: [number, number, number] = [0.85, 0.88, 0.92],
    width = 0.8,
  ): void {
    const y1 = PAGE_H - topY1;
    const y2 = PAGE_H - topY2;
    this.ops().push(
      `q ${width.toFixed(2)} w ${rgb.map((c) => c.toFixed(3)).join(" ")} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`,
    );
  }

  text(
    str: string,
    x: number,
    topY: number,
    opts?: { font?: FontKey; size?: number; rgb?: [number, number, number] },
  ): void {
    const font = opts?.font ?? "F1";
    const size = opts?.size ?? 10;
    const rgb = opts?.rgb ?? [0.06, 0.09, 0.16];
    const pdfY = PAGE_H - topY - size * 0.82;
    this.ops().push(
      `q ${rgb.map((c) => c.toFixed(3)).join(" ")} rg BT /${font} ${size.toFixed(1)} Tf ${x.toFixed(2)} ${pdfY.toFixed(2)} Td (${sanitizePdfText(str)}) Tj ET Q`,
    );
  }

  drawQr(qrPayload: string, x: number, topY: number, boxSizePt = 74): void {
    const matrix = generateQrMatrix(qrPayload);
    const n = matrix.length;
    const quiet = 2;
    const cell = boxSizePt / (n + quiet * 2);

    this.rect(x, topY, boxSizePt, boxSizePt, {
      fillRgb: [1, 1, 1],
      strokeRgb: [0.8, 0.84, 0.9],
      lineWidth: 0.6,
    });

    const cmds: string[] = ["q 0.06 0.09 0.16 rg"];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!matrix[r][c]) continue;
        const px = x + (c + quiet) * cell;
        const py = PAGE_H - (topY + (r + quiet + 1) * cell);
        cmds.push(`${px.toFixed(2)} ${py.toFixed(2)} ${cell.toFixed(2)} ${cell.toFixed(2)} re`);
      }
    }
    cmds.push("f Q");
    this.ops().push(cmds.join(" "));
  }

  toBuffer(title: string): Buffer {
    const objects: string[] = [];
    const addObj = (body: string) => {
      objects.push(body);
      return objects.length; // 1-based object ID
    };

    const f1Id = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2Id = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const f3Id = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");

    const pagesObjPlaceholderIndex = objects.length;
    addObj(""); // placeholder for /Pages
    const pagesObjId = pagesObjPlaceholderIndex + 1;

    const pageIds: number[] = [];
    for (const pageOps of this.pages) {
      const streamData = pageOps.join("\n");
      const contentId = addObj(
        `<< /Length ${Buffer.byteLength(streamData, "latin1")} >>\nstream\n${streamData}\nendstream`,
      );
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R /F3 ${f3Id} 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
      pageIds.push(pageId);
    }

    objects[pagesObjPlaceholderIndex] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

    const infoId = addObj(
      `<< /Title (${sanitizePdfText(title)}) /Producer (PKBM LMS Digital Document Engine) >>`,
    );
    const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`);

    const chunks: string[] = ["%PDF-1.4\n"];
    const offsets: number[] = [0];
    let byteLen = Buffer.byteLength(chunks[0], "latin1");

    for (let i = 0; i < objects.length; i++) {
      offsets.push(byteLen);
      const block = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
      chunks.push(block);
      byteLen += Buffer.byteLength(block, "latin1");
    }

    const xrefOffset = byteLen;
    const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
    for (let i = 1; i <= objects.length; i++) {
      xrefLines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    xrefLines.push(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
    );
    chunks.push(xrefLines.join(""));

    return Buffer.from(chunks.join(""), "latin1");
  }
}

export interface InstitutionHeaderInfo {
  name: string;
  npsn: string;
  accreditation: string;
  accreditationNumber: string;
  operationalPermit: string;
  principalName: string;
  address: string;
  phone: string;
  email: string;
}

function drawKopSurat(pdf: PdfCanvas, inst: InstitutionHeaderInfo): number {
  pdf.rect(40, 32, PAGE_W - 80, 68, { fillRgb: [0.118, 0.227, 0.541] });
  pdf.text("SATUAN PENDIDIKAN NONFORMAL - PENDIDIKAN KESETARAAN RESMI", 54, 42, {
    font: "F2",
    size: 8.5,
    rgb: [0.75, 0.93, 0.9],
  });
  pdf.text(inst.name.toUpperCase(), 54, 54, {
    font: "F2",
    size: 16,
    rgb: [1, 1, 1],
  });
  pdf.text(
    `NPSN: ${inst.npsn}  |  Akreditasi BAN-PDM: ${inst.accreditation}  |  Izin: ${inst.operationalPermit}`,
    54,
    74,
    { font: "F1", size: 8.5, rgb: [0.9, 0.95, 1] },
  );
  pdf.text(`${inst.address}  |  Telp: ${inst.phone}`, 54, 86, {
    font: "F1",
    size: 8,
    rgb: [0.82, 0.89, 0.98],
  });
  pdf.line(40, 106, PAGE_W - 40, 106, [0.059, 0.463, 0.431], 2);
  return 120;
}

export function buildReportCardPdf(input: {
  institution: InstitutionHeaderInfo;
  docNumber: string;
  verifyCode: string;
  verifyUrl: string;
  status: string;
  approvedAtLabel: string;
  studentName: string;
  nisn: string;
  classroomName: string;
  programName: string;
  phase: string;
  academicPeriod: string;
  grades: Array<{
    subjectName: string;
    category: string;
    targetSkk: number;
    achievedSkk: number;
    finalScore: number;
    predicate: string;
    competencyNote: string;
  }>;
  attendance: { hadir: number; izin: number; sakit: number; alpha: number };
  waliNotes: string;
  p5Notes?: string | null;
  promotionDecision?: string | null;
}): Buffer {
  const pdf = new PdfCanvas();
  let y = drawKopSurat(pdf, input.institution);

  pdf.text("LAPORAN HASIL BELAJAR (E-RAPOR PENDIDIKAN KESETARAAN)", 40, y, {
    font: "F2",
    size: 12.5,
    rgb: [0.118, 0.227, 0.541],
  });
  pdf.text(`No. Dokumen: ${input.docNumber}`, PAGE_W - 215, y + 2, {
    font: "F3",
    size: 8.5,
    rgb: [0.28, 0.33, 0.41],
  });
  y += 20;

  // Student metadata box
  pdf.rect(40, y, PAGE_W - 80, 56, {
    fillRgb: [0.973, 0.98, 0.988],
    strokeRgb: [0.88, 0.91, 0.94],
    lineWidth: 0.7,
  });
  pdf.text(`Nama Warga Belajar : ${input.studentName}`, 50, y + 9, { font: "F2", size: 9.5 });
  pdf.text(`NISN               : ${input.nisn}`, 50, y + 24, { font: "F3", size: 9 });
  pdf.text(`Program / Fase     : ${input.programName} (Fase ${input.phase})`, 50, y + 38, { size: 9 });

  pdf.text(`Rombel   : ${input.classroomName}`, 310, y + 9, { size: 9 });
  pdf.text(`Periode  : ${input.academicPeriod}`, 310, y + 24, { size: 9 });
  pdf.text(
    `Status   : ${input.status === "VALID" ? "SAH & TERVERIFIKASI QR" : "DRAF / MENUNGGU TTD"}`,
    310,
    y + 38,
    {
      font: "F2",
      size: 8.5,
      rgb: input.status === "VALID" ? [0.08, 0.5, 0.24] : [0.71, 0.33, 0.04],
    },
  );
  y += 68;

  const renderGroup = (title: string, rows: typeof input.grades) => {
    pdf.text(title, 40, y, { font: "F2", size: 10, rgb: [0.059, 0.463, 0.431] });
    y += 14;

    // Table header
    pdf.rect(40, y, PAGE_W - 80, 20, { fillRgb: [0.118, 0.227, 0.541] });
    pdf.text("Mata Pelajaran", 48, y + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
    pdf.text("SKK", 230, y + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
    pdf.text("Nilai", 275, y + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
    pdf.text("Pred", 312, y + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
    pdf.text("Capaian Kompetensi", 345, y + 5, { font: "F2", size: 8.5, rgb: [1, 1, 1] });
    y += 20;

    if (rows.length === 0) {
      pdf.rect(40, y, PAGE_W - 80, 20, { strokeRgb: [0.88, 0.91, 0.94] });
      pdf.text("Belum ada nilai terekam pada kelompok ini.", 48, y + 5, { size: 8.5 });
      y += 24;
      return;
    }

    for (const row of rows) {
      const noteLines = wrapText(row.competencyNote || "-", 38).slice(0, 2);
      const rowH = Math.max(24, noteLines.length * 11 + 8);
      if (y + rowH > PAGE_H - 165) {
        pdf.addPage();
        y = 45;
      }
      pdf.rect(40, y, PAGE_W - 80, rowH, { strokeRgb: [0.88, 0.91, 0.94], lineWidth: 0.6 });
      pdf.text(row.subjectName.slice(0, 32), 48, y + 6, { font: "F2", size: 8.5 });
      pdf.text(`${row.achievedSkk}/${row.targetSkk}`, 228, y + 6, { font: "F3", size: 8.5 });
      pdf.text(row.finalScore.toFixed(1), 275, y + 6, { font: "F2", size: 9 });
      pdf.text(row.predicate, 317, y + 6, { font: "F2", size: 9 });
      noteLines.forEach((ln, idx) => {
        pdf.text(ln, 345, y + 5 + idx * 10.5, { size: 8 });
      });
      y += rowH;
    }
    y += 10;
  };

  const umum = input.grades.filter((g) => g.category !== "PEMBERDAYAAN_P5");
  const p5 = input.grades.filter((g) => g.category === "PEMBERDAYAAN_P5");
  renderGroup("A. Kelompok Mata Pelajaran Umum", umum);
  renderGroup("B. Kelompok Pemberdayaan & Keterampilan (Profil Pelajar Pancasila / P5)", p5);

  if (y > PAGE_H - 190) {
    pdf.addPage();
    y = 45;
  }

  // Attendance & Wali Notes
  pdf.rect(40, y, PAGE_W - 80, 54, {
    fillRgb: [0.973, 0.98, 0.988],
    strokeRgb: [0.88, 0.91, 0.94],
  });
  pdf.text(
    `Rekap Kehadiran Sesi: Hadir ${input.attendance.hadir} | Sakit ${input.attendance.sakit} | Izin ${input.attendance.izin} | Tanpa Ket. ${input.attendance.alpha}`,
    48,
    y + 7,
    { font: "F2", size: 8.5 },
  );
  const waliLines = wrapText(`Catatan Wali Rombel: ${input.waliNotes}`, 86).slice(0, 2);
  waliLines.forEach((ln, idx) => pdf.text(ln, 48, y + 21 + idx * 11, { size: 8.5 }));
  if (input.promotionDecision) {
    pdf.text(`Keputusan Semester: ${input.promotionDecision}`, 48, y + 42, {
      font: "F2",
      size: 8.5,
      rgb: [0.059, 0.463, 0.431],
    });
  }
  y += 66;

  // QR Verification & Principal Digital Signature Block
  pdf.drawQr(input.verifyUrl, 40, y, 72);
  pdf.text("Verifikasi Keaslian Dokumen (QR):", 122, y + 6, { font: "F2", size: 8.5 });
  pdf.text(`Kode: ${input.verifyCode}`, 122, y + 19, { font: "F3", size: 9, rgb: [0.118, 0.227, 0.541] });
  pdf.text(input.verifyUrl.slice(0, 52), 122, y + 32, { font: "F3", size: 7.5, rgb: [0.35, 0.4, 0.48] });
  pdf.text(
    input.status === "VALID"
      ? "Dokumen ini telah ditandatangani secara elektronik (QR) dan dinyatakan SAH."
      : "Draf belum disahkan Kepala PKBM.",
    122,
    y + 47,
    { size: 8, rgb: [0.35, 0.4, 0.48] },
  );

  pdf.text(`Ditetapkan: ${input.approvedAtLabel}`, 380, y + 6, { size: 8.5 });
  pdf.text("Kepala PKBM,", 380, y + 19, { size: 8.5 });
  pdf.text(
    input.status === "VALID" ? "[Ditandatangani Digital via QR]" : "[Menunggu Pengesahan]",
    380,
    y + 38,
    { font: "F3", size: 7.5, rgb: [0.059, 0.463, 0.431] },
  );
  pdf.text(input.institution.principalName, 380, y + 56, { font: "F2", size: 9.5 });

  return pdf.toBuffer(`E-Rapor ${input.studentName} - ${input.verifyCode}`);
}

export function buildLetterPdf(input: {
  institution: InstitutionHeaderInfo;
  docTypeLabel: string;
  docNumber: string;
  verifyCode: string;
  verifyUrl: string;
  title: string;
  recipientName: string;
  recipientNisn: string;
  programName: string;
  academicPeriod: string;
  bodyText: string;
  status: string;
  approvedAtLabel: string;
}): Buffer {
  const pdf = new PdfCanvas();
  let y = drawKopSurat(pdf, input.institution);
  y += 10;

  pdf.text(input.docTypeLabel.toUpperCase(), 40, y, {
    font: "F2",
    size: 14,
    rgb: [0.118, 0.227, 0.541],
  });
  pdf.text(`Nomor: ${input.docNumber}`, 40, y + 18, { font: "F3", size: 10 });
  y += 42;

  pdf.text(
    `Yang bertanda tangan di bawah ini, Kepala ${input.institution.name} (NPSN ${input.institution.npsn}),`,
    40,
    y,
    { size: 10.5 },
  );
  pdf.text("menerangkan dengan sesungguhnya bahwa:", 40, y + 15, { size: 10.5 });
  y += 38;

  pdf.rect(40, y, PAGE_W - 80, 82, {
    fillRgb: [0.973, 0.98, 0.988],
    strokeRgb: [0.85, 0.89, 0.93],
  });
  pdf.text(`Nama Warga Belajar  :  ${input.recipientName}`, 54, y + 12, { font: "F2", size: 10.5 });
  pdf.text(`NISN                :  ${input.recipientNisn}`, 54, y + 30, { font: "F3", size: 10 });
  pdf.text(`Program Pendidikan  :  ${input.programName}`, 54, y + 47, { size: 10 });
  pdf.text(`Tahun / Periode     :  ${input.academicPeriod}`, 54, y + 63, { size: 10 });
  y += 102;

  const lines = wrapText(input.bodyText, 78);
  for (const ln of lines) {
    if (y > PAGE_H - 145) {
      pdf.addPage();
      y = 50;
    }
    pdf.text(ln, 40, y, { size: 10.5 });
    y += 15;
  }
  y += 25;

  if (y > PAGE_H - 135) {
    pdf.addPage();
    y = 50;
  }

  // QR & Signature block
  pdf.drawQr(input.verifyUrl, 40, y, 80);
  pdf.text("Verifikasi Keaslian Dokumen:", 132, y + 8, { font: "F2", size: 9 });
  pdf.text(`Kode QR: ${input.verifyCode}`, 132, y + 23, { font: "F3", size: 9.5, rgb: [0.118, 0.227, 0.541] });
  pdf.text(input.verifyUrl.slice(0, 48), 132, y + 38, { font: "F3", size: 7.5, rgb: [0.35, 0.4, 0.48] });
  pdf.text(
    input.status === "VALID" ? "STATUS: DOKUMEN SAH & BERLAKU" : `STATUS: ${input.status}`,
    132,
    y + 55,
    {
      font: "F2",
      size: 8.5,
      rgb: input.status === "VALID" ? [0.08, 0.5, 0.24] : [0.7, 0.15, 0.15],
    },
  );

  pdf.text(`Diterbitkan: ${input.approvedAtLabel}`, 370, y + 8, { size: 9.5 });
  pdf.text(`Kepala ${input.institution.name},`, 370, y + 23, { size: 9.5 });
  pdf.text(
    input.status === "VALID" ? "[TTD Elektronik QR Sah]" : "[Belum Disahkan]",
    370,
    y + 45,
    { font: "F3", size: 8, rgb: [0.059, 0.463, 0.431] },
  );
  pdf.text(input.institution.principalName, 370, y + 66, { font: "F2", size: 10.5 });

  return pdf.toBuffer(`${input.title} - ${input.verifyCode}`);
}

export function buildReceiptPdf(input: {
  institution: InstitutionHeaderInfo;
  receiptNumber: string;
  studentName: string;
  nisn: string;
  invoiceTitle: string;
  period: string;
  amountFormatted: string;
  paidAtLabel: string;
  verifiedBy: string;
}): Buffer {
  const pdf = new PdfCanvas();
  let y = drawKopSurat(pdf, input.institution);
  y += 6;

  pdf.text("KUITANSI PEMBAYARAN RESMI PENDIDIKAN KESETARAAN", 40, y, {
    font: "F2",
    size: 13,
    rgb: [0.118, 0.227, 0.541],
  });
  pdf.text(`No. Kuitansi: ${input.receiptNumber}`, 40, y + 18, {
    font: "F3",
    size: 10,
    rgb: [0.059, 0.463, 0.431],
  });
  y += 40;

  pdf.rect(40, y, PAGE_W - 80, 125, {
    fillRgb: [0.973, 0.98, 0.988],
    strokeRgb: [0.84, 0.88, 0.92],
  });
  pdf.text(`Telah Terima Dari   :  ${input.studentName} (NISN ${input.nisn})`, 54, y + 16, {
    font: "F2",
    size: 10,
  });
  pdf.text(`Untuk Pembayaran    :  ${input.invoiceTitle}`, 54, y + 36, { size: 10 });
  pdf.text(`Periode Tagihan     :  ${input.period}`, 54, y + 54, { size: 10 });
  pdf.text(`Nominal Terbayar    :  ${input.amountFormatted}`, 54, y + 76, {
    font: "F2",
    size: 12,
    rgb: [0.08, 0.5, 0.24],
  });
  pdf.text(`Status Pembayaran   :  LUNAS & TERVERIFIKASI`, 54, y + 98, {
    font: "F2",
    size: 9.5,
    rgb: [0.059, 0.463, 0.431],
  });
  y += 145;

  pdf.text(`Tanggal Verifikasi: ${input.paidAtLabel}`, 350, y, { size: 9.5 });
  pdf.text("Operator / Bendahara PKBM,", 350, y + 16, { size: 9.5 });
  pdf.text(input.verifiedBy, 350, y + 52, { font: "F2", size: 10 });

  return pdf.toBuffer(`Kuitansi ${input.receiptNumber}`);
}
