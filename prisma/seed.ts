import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
import { savePrivateFile } from "../src/lib/storage";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database PKBM Tunas Mandiri...");

  await prisma.institutionSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      name: "PKBM Tunas Mandiri",
      tagline:
        "Pendidikan Kesetaraan Resmi Paket B (SMP) & Paket C (SMA) — Fleksibel untuk Usia Sekolah dan Pekerja",
      npsn: "P9984210",
      accreditation: "A (Unggul)",
      accreditationNumber: "SK BAN-PDM No. 142/BAN-PDM/SK/2024",
      operationalPermit: "421.9/088/Disdik-PNF/2021",
      dapodikStatus: "Aktif & Tersinkronisasi Dapodik Kemendikdasmen",
      principalName: "Drs. Hendra Wijaya, M.Pd.",
      address:
        "Jl. Pendidikan Raya No. 45, Kel. Sukamaju, Kec. Cibeunying, Kota Bandung 40124",
      phone: "(022) 720-4812",
      whatsapp: "6281234567890",
      email: "halo@pkbmtunasmandiri.sch.id",
      serviceHours: "Senin–Sabtu, 08.00–17.00 WIB (Kelas Pekerja s.d. 20.30 WIB)",
      vision:
        "Menjadi pusat pendidikan kesetaraan dan pemberdayaan masyarakat yang kredibel, inklusif, dan adaptif terhadap perkembangan era digital.",
      mission:
        "Menyelenggarakan pendidikan Paket B dan Paket C berbasis Kurikulum Merdeka Kesetaraan yang diakui negara.\nMemfasilitasi pembelajaran blended (tatap muka, tutorial, dan daring mandiri) yang ramah bagi pelajar maupun pekerja.\nMembekali warga belajar dengan keterampilan vokasi dan kewirausahaan (P5) yang siap diterapkan di dunia kerja.",
    },
  });

  const activeYear = await prisma.academicYear.upsert({
    where: { id: "ay-2026-ganjil" },
    update: { isActive: true },
    create: {
      id: "ay-2026-ganjil",
      name: "2026/2027",
      semester: "GANJIL",
      isActive: true,
    },
  });

  const paketB = await prisma.program.upsert({
    where: { code: "PAKET_B" },
    update: {},
    create: {
      code: "PAKET_B",
      name: "Program Paket B",
      equivalentLevel: "Setara SMP / MTs",
      phases: "Fase D (Kelas 7, 8, 9)",
      jpMinutes: 40,
      description:
        "Program pendidikan kesetaraan jenjang menengah pertama untuk lulusan SD/MI/Paket A atau pindahan SMP. Menerapkan Kurikulum Merdeka dengan keseimbangan mapel umum dan pemberdayaan keterampilan hidup.",
      scheduleSummary:
        "Blended: Modul daring fleksibel + Tutorial/Tatap Muka 2x seminggu (Selasa & Kamis / Sabtu untuk kelas pekerja).",
      registrationFee: 150000,
      monthlyFee: 125000,
      isActive: true,
    },
  });

  const paketC = await prisma.program.upsert({
    where: { code: "PAKET_C" },
    update: {},
    create: {
      code: "PAKET_C",
      name: "Program Paket C",
      equivalentLevel: "Setara SMA / MA",
      phases: "Fase E (Kelas 10) & Fase F (Kelas 11, 12)",
      jpMinutes: 45,
      description:
        "Program pendidikan kesetaraan jenjang menengah atas untuk lulusan SMP/MTs/Paket B atau pekerja yang ingin meraih ijazah SMA resmi guna melanjutkan kuliah, melamar kerja, atau pengembangan karier.",
      scheduleSummary:
        "Blended: Modul daring 24/7 + Tutorial Daring (Rabu malam) & Tatap Muka/Praktik P5 (Sabtu/Minggu).",
      registrationFee: 200000,
      monthlyFee: 175000,
      isActive: true,
    },
  });

  const subjectsData = [
    // Paket B (Fase D)
    {
      programId: paketB.id,
      code: "PB-BIN",
      name: "Bahasa Indonesia",
      phase: "D",
      category: "UMUM",
      targetSkk: 4,
      description: "Literasi teks informasi, eksposisi, dan komunikasi efektif sehari-hari.",
    },
    {
      programId: paketB.id,
      code: "PB-MTK",
      name: "Matematika",
      phase: "D",
      category: "UMUM",
      targetSkk: 4,
      description: "Numerasi terapan, aljabar dasar, geometri, dan statistika sederhana.",
    },
    {
      programId: paketB.id,
      code: "PB-IPA",
      name: "Ilmu Pengetahuan Alam (IPA)",
      phase: "D",
      category: "UMUM",
      targetSkk: 3,
      description: "Sains terpadu berbasis fenomena lingkungan sekitar dan praktikum sederhana.",
    },
    {
      programId: paketB.id,
      code: "PB-P5-KOMP",
      name: "Pemberdayaan: Aplikasi Perkantoran & Literasi Digital",
      phase: "D",
      category: "PEMBERDAYAAN_P5",
      targetSkk: 3,
      description: "Projek P5 pengolahan dokumen, spreadsheet dasar, dan etika komunikasi digital.",
    },
    // Paket C (Fase E & F)
    {
      programId: paketC.id,
      code: "PC-BIN",
      name: "Bahasa Indonesia",
      phase: "F",
      category: "UMUM",
      targetSkk: 4,
      description: "Penulisan karya ilmiah, surat lamaran kerja, dan penalaran literasi tingkat lanjut.",
    },
    {
      programId: paketC.id,
      code: "PC-MTK",
      name: "Matematika",
      phase: "F",
      category: "UMUM",
      targetSkk: 4,
      description: "Logika matematika, peluang, matriks, dan kalkulasi keuangan praktis.",
    },
    {
      programId: paketC.id,
      code: "PC-BIG",
      name: "Bahasa Inggris",
      phase: "F",
      category: "UMUM",
      targetSkk: 3,
      description: "Komunikasi kerja, pemahaman bacaan akademik, dan presentasi singkat.",
    },
    {
      programId: paketC.id,
      code: "PC-EKO",
      name: "Ekonomi & Pengantar Bisnis",
      phase: "F",
      category: "UMUM",
      targetSkk: 3,
      description: "Prinsip ekonomi mikro, akuntansi sederhana, dan perencanaan usaha.",
    },
    {
      programId: paketC.id,
      code: "PC-P5-DESAIN",
      name: "Keterampilan P5: Desain Grafis & Konten Digital UMKM",
      phase: "F",
      category: "PEMBERDAYAAN_P5",
      targetSkk: 4,
      description: "Projek pemberdayaan pembuatan materi promosi digital dan katalog produk UMKM lokal.",
    },
  ];

  const subjects: Record<string, { id: string }> = {};
  for (const s of subjectsData) {
    const record = await prisma.subject.upsert({
      where: { code: s.code },
      update: s,
      create: s,
    });
    subjects[s.code] = record;
  }

  // Demo accounts (password for all demo accounts: pkbm123)
  const demoPass = hashPassword("pkbm123");

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@pkbm.id" },
    update: {},
    create: {
      email: "admin@pkbm.id",
      name: "Rina Kartika (Operator PKBM)",
      passwordHash: demoPass,
      role: "ADMIN",
      phone: "081234567890",
    },
  });

  const kepalaUser = await prisma.user.upsert({
    where: { email: "kepala@pkbm.id" },
    update: {},
    create: {
      email: "kepala@pkbm.id",
      name: "Drs. Hendra Wijaya, M.Pd.",
      passwordHash: demoPass,
      role: "KEPALA_PKBM",
      phone: "081211112222",
    },
  });

  const tutorUser1 = await prisma.user.upsert({
    where: { email: "tutor@pkbm.id" },
    update: {},
    create: {
      email: "tutor@pkbm.id",
      name: "Budi Santoso, S.Pd.",
      passwordHash: demoPass,
      role: "TUTOR",
      phone: "081222223333",
    },
  });

  const tutorUser2 = await prisma.user.upsert({
    where: { email: "tutor.p5@pkbm.id" },
    update: {},
    create: {
      email: "tutor.p5@pkbm.id",
      name: "Nadia Permata, S.Kom.",
      passwordHash: demoPass,
      role: "TUTOR",
      phone: "081233334444",
    },
  });

  const tutor1 = await prisma.tutorProfile.upsert({
    where: { userId: tutorUser1.id },
    update: {},
    create: {
      userId: tutorUser1.id,
      nuptk: "4851765666130042",
      education: "S1 Pendidikan Bahasa Indonesia — UPI",
      specialization: "Bahasa Indonesia & Pendampingan Andragogi",
      bio: "Berpengalaman 9 tahun mendampingi warga belajar Paket B & C dengan pendekatan belajar kontekstual.",
    },
  });

  const tutor2 = await prisma.tutorProfile.upsert({
    where: { userId: tutorUser2.id },
    update: {},
    create: {
      userId: tutorUser2.id,
      nuptk: "7144770671230118",
      education: "S1 Teknik Informatika",
      specialization: "Literasi Digital, Desain Grafis & Projek P5 UMKM",
      bio: "Praktisi industri kreatif dan tutor vokasi pemberdayaan masyarakat berbasis keterampilan digital.",
    },
  });

  const siswaUser1 = await prisma.user.upsert({
    where: { email: "siswa@pkbm.id" },
    update: {},
    create: {
      email: "siswa@pkbm.id",
      name: "Dimas Pratama",
      passwordHash: demoPass,
      role: "WARGA_BELAJAR",
      phone: "085611112222",
    },
  });

  const siswaUser2 = await prisma.user.upsert({
    where: { email: "siti@pkbm.id" },
    update: {},
    create: {
      email: "siti@pkbm.id",
      name: "Siti Rahmawati",
      passwordHash: demoPass,
      role: "WARGA_BELAJAR",
      phone: "085622223333",
    },
  });

  const student1 = await prisma.studentProfile.upsert({
    where: { userId: siswaUser1.id },
    update: {},
    create: {
      userId: siswaUser1.id,
      nisn: "0048129301",
      nik: "3273041205040002",
      birthPlace: "Bandung",
      birthDate: "2004-05-12",
      motherName: "Sri Wahyuni",
      address: "Jl. Antapani Lama No. 12, Bandung",
      fundingType: "MANDIRI_BERBAYAR",
      status: "AKTIF",
    },
  });

  const student2 = await prisma.studentProfile.upsert({
    where: { userId: siswaUser2.id },
    update: {},
    create: {
      userId: siswaUser2.id,
      nisn: "0109283745",
      nik: "3273082409100001",
      birthPlace: "Cimahi",
      birthDate: "2010-09-24",
      motherName: "Yanti Suryani",
      address: "Jl. Cicaheum No. 88, Bandung",
      fundingType: "BOP_GRATIS",
      status: "AKTIF",
    },
  });

  // Classrooms (Rombel)
  const rombelC12 = await prisma.classroom.upsert({
    where: { id: "rombel-c-12a" },
    update: {},
    create: {
      id: "rombel-c-12a",
      academicYearId: activeYear.id,
      programId: paketC.id,
      name: "Paket C • Fase F (Kelas 12 Pekerja)",
      phase: "F",
      gradeLevel: 12,
      waliTutorId: tutor1.id,
    },
  });

  const rombelB8 = await prisma.classroom.upsert({
    where: { id: "rombel-b-8a" },
    update: {},
    create: {
      id: "rombel-b-8a",
      academicYearId: activeYear.id,
      programId: paketB.id,
      name: "Paket B • Fase D (Kelas 8 Reguler)",
      phase: "D",
      gradeLevel: 8,
      waliTutorId: tutor2.id,
    },
  });

  await prisma.enrollment.upsert({
    where: {
      studentId_classroomId: { studentId: student1.id, classroomId: rombelC12.id },
    },
    update: {},
    create: { studentId: student1.id, classroomId: rombelC12.id, status: "AKTIF" },
  });

  await prisma.enrollment.upsert({
    where: {
      studentId_classroomId: { studentId: student2.id, classroomId: rombelB8.id },
    },
    update: {},
    create: { studentId: student2.id, classroomId: rombelB8.id, status: "AKTIF" },
  });

  // Teaching assignments
  const taCBin = await prisma.teachingAssignment.upsert({
    where: {
      classroomId_subjectId: {
        classroomId: rombelC12.id,
        subjectId: subjects["PC-BIN"].id,
      },
    },
    update: {},
    create: {
      classroomId: rombelC12.id,
      subjectId: subjects["PC-BIN"].id,
      tutorId: tutor1.id,
    },
  });

  const taCP5 = await prisma.teachingAssignment.upsert({
    where: {
      classroomId_subjectId: {
        classroomId: rombelC12.id,
        subjectId: subjects["PC-P5-DESAIN"].id,
      },
    },
    update: {},
    create: {
      classroomId: rombelC12.id,
      subjectId: subjects["PC-P5-DESAIN"].id,
      tutorId: tutor2.id,
    },
  });

  await prisma.teachingAssignment.upsert({
    where: {
      classroomId_subjectId: {
        classroomId: rombelB8.id,
        subjectId: subjects["PB-P5-KOMP"].id,
      },
    },
    update: {},
    create: {
      classroomId: rombelB8.id,
      subjectId: subjects["PB-P5-KOMP"].id,
      tutorId: tutor2.id,
    },
  });

  // Modules
  const mod1 = await prisma.learningModule.upsert({
    where: { id: "mod-pc-bin-1" },
    update: {},
    create: {
      id: "mod-pc-bin-1",
      teachingAssignmentId: taCBin.id,
      title: "Modul 1: Menyusun Surat Lamaran Kerja & CV Profesional",
      summary: "Struktur surat resmi, bahasa efektif, dan penyesuaian portofolio kerja.",
      content:
        "Pada modul ini warga belajar mempelajari struktur surat lamaran kerja yang baku sesuai EYD V, cara menonjolkan pengalaman kerja/keterampilan, serta latihan merevisi contoh surat lamaran.",
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      attachmentName: "Modul-1-Surat-Lamaran-PaketC.pdf",
      estimatedJp: 3,
      orderIndex: 1,
    },
  });

  await prisma.learningModule.upsert({
    where: { id: "mod-pc-bin-2" },
    update: {},
    create: {
      id: "mod-pc-bin-2",
      teachingAssignmentId: taCBin.id,
      title: "Modul 2: Penalaran Teks Editorial & Persiapan AKM Literasi",
      summary: "Membedakan fakta vs opini serta menganalisis argumen media massa.",
      content:
        "Modul ini melatih kemampuan berpikir kritis dalam membaca artikel opini dan berita terkini sebagai bekal Ujian Pendidikan Kesetaraan (UPK).",
      attachmentName: "Modul-2-Editorial-AKM.pdf",
      estimatedJp: 3,
      orderIndex: 2,
    },
  });

  await prisma.learningModule.upsert({
    where: { id: "mod-pc-p5-1" },
    update: {},
    create: {
      id: "mod-pc-p5-1",
      teachingAssignmentId: taCP5.id,
      title: "Projek P5: Merancang Poster Promosi UMKM Berbasis HP",
      summary: "Prinsip tipografi, warna kontras, dan ekspor aset promosi untuk WhatsApp & Instagram.",
      content:
        "Warga belajar membuat 1 poster produk usaha lokal (bisa usaha sendiri atau tetangga) menggunakan aplikasi desain ringan di ponsel.",
      attachmentName: "Panduan-Projek-P5-Desain-UMKM.pdf",
      estimatedJp: 6,
      orderIndex: 1,
    },
  });

  await prisma.moduleProgress.upsert({
    where: { moduleId_studentId: { moduleId: mod1.id, studentId: student1.id } },
    update: {},
    create: { moduleId: mod1.id, studentId: student1.id },
  });

  // Blended Class Sessions
  const session1 = await prisma.classSession.upsert({
    where: { id: "sess-pc-bin-1" },
    update: {},
    create: {
      id: "sess-pc-bin-1",
      teachingAssignmentId: taCBin.id,
      title: "Tutorial Daring: Review Draf Surat Lamaran Kerja",
      mode: "TUTORIAL",
      durationJp: 2,
      scheduledAt: new Date("2026-12-12T19:00:00+07:00"),
      meetingUrl: "https://meet.google.com/pkbm-tunas-bin12",
      attendanceCode: "BIN12A",
    },
  });

  await prisma.classSession.upsert({
    where: { id: "sess-pc-p5-1" },
    update: {},
    create: {
      id: "sess-pc-p5-1",
      teachingAssignmentId: taCP5.id,
      title: "Tatap Muka Praktik P5: Klinik Desain Katalog Produk",
      mode: "TATAP_MUKA",
      durationJp: 2,
      scheduledAt: new Date("2026-12-14T09:00:00+07:00"),
      attendanceCode: "P5DESAIN",
    },
  });

  await prisma.attendance.upsert({
    where: { sessionId_studentId: { sessionId: session1.id, studentId: student1.id } },
    update: {},
    create: { sessionId: session1.id, studentId: student1.id, status: "HADIR" },
  });

  // Invoices
  await prisma.invoice.upsert({
    where: { id: "inv-dimas-des-2026" },
    update: {},
    create: {
      id: "inv-dimas-des-2026",
      studentId: student1.id,
      title: "SPP Bulanan Paket C — Desember 2026",
      period: "2026-12",
      amount: 175000,
      status: "UNPAID",
    },
  });

  await prisma.invoice.upsert({
    where: { id: "inv-siti-bop-2026" },
    update: {},
    create: {
      id: "inv-siti-bop-2026",
      studentId: student2.id,
      title: "Biaya Pendidikan Semester Ganjil 2026/2027",
      period: "2026-Ganjil",
      amount: 0,
      status: "WAIVED_BOP",
      proofNote: "Bebas biaya — Penerima Subsidi BOP Kesetaraan (< 21 tahun)",
    },
  });

  // PPDB Wave (Gelombang 1)
  const wave1 = await prisma.ppdbWave.upsert({
    where: { id: "wave-2026-1" },
    update: {},
    create: {
      id: "wave-2026-1",
      name: "Gelombang 1 — Tahun Ajaran 2026/2027",
      academicYear: "2026/2027",
      startDate: "2026-11-01",
      endDate: "2027-02-28",
      quota: 120,
      isOpen: true,
      announcement:
        "Tersedia kuota Subsidi BOP Gratis (usia < 21 tahun) dan Kelas Pekerja Fleksibel (Sabtu/Minggu & Daring Malam).",
    },
  });

  // Sample PPDB Applications
  const ppdb1 = await prisma.ppdbApplication.upsert({
    where: { regCode: "PPDB-2026-0001" },
    update: { waveId: wave1.id },
    create: {
      regCode: "PPDB-2026-0001",
      waveId: wave1.id,
      fullName: "Andi Kurniawan",
      nik: "3273101503010004",
      nisn: "0019482716",
      birthPlace: "Bandung",
      birthDate: "2001-03-15",
      motherName: "Nining Suryati",
      phone: "081344556677",
      email: "andi.kurniawan@example.com",
      address: "Jl. Kiaracondong Gg. Mawar No. 9, Bandung",
      guardianName: "Dedi Kurniawan",
      guardianPhone: "081344550011",
      occupation: "Teknisi Bengkel / Pekerja",
      programCode: "PAKET_C",
      entryType: "BARU",
      fundingRequest: "MANDIRI_BERBAYAR",
      previousSchool: "SMPN 18 Bandung (Lulus 2016)",
      documentsSummary: "Ijazah SMP, Kartu Keluarga, Akta Kelahiran, KTP, Pas Foto Merah",
      status: "BARU",
      reviewNotes: "Menunggu verifikasi berkas oleh Operator PKBM.",
    },
  });

  const ppdb2 = await prisma.ppdbApplication.upsert({
    where: { regCode: "PPDB-2026-0002" },
    update: { waveId: wave1.id },
    create: {
      regCode: "PPDB-2026-0002",
      waveId: wave1.id,
      fullName: "Nabila Azzahra",
      nik: "3273124807110002",
      nisn: "0118273645",
      birthPlace: "Garut",
      birthDate: "2011-07-08",
      motherName: "Lilis Komalasari",
      phone: "082199887766",
      email: "nabila.ortu@example.com",
      address: "Jl. Ujungberung Indah Blok C4, Bandung",
      guardianName: "Lilis Komalasari (Ibu)",
      guardianPhone: "082199887766",
      occupation: "Pelajar Usia Sekolah",
      programCode: "PAKET_B",
      entryType: "PINDAHAN",
      fundingRequest: "BOP_GRATIS",
      previousSchool: "MTs Al-Hidayah (Pindahan Kelas 8)",
      documentsSummary: "Ijazah SD, KK, Akta Lahir, Surat Mutasi & Rapor Kelas 7",
      status: "TERVERIFIKASI",
      reviewNotes: "Berkas lengkap dan memenuhi syarat subsidi BOP Kesetaraan.",
    },
  });

  // Minimal 1x1 teal PNG placeholder stored in private storage for seeded PPDB docs
  const samplePngBuffer = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );

  const existingPpdb1Docs = await prisma.ppdbDocument.count({
    where: { applicationId: ppdb1.id },
  });
  if (existingPpdb1Docs === 0) {
    for (const [docType, fileName] of [
      ["IJAZAH", "ijazah-smp-andi.png"],
      ["KK", "kartu-keluarga-andi.png"],
      ["KTP", "ktp-andi.png"],
    ] as const) {
      const saved = await savePrivateFile({
        folder: `ppdb/${ppdb1.regCode}`,
        originalName: fileName,
        mimeType: "image/png",
        buffer: samplePngBuffer,
      });
      await prisma.ppdbDocument.create({
        data: {
          applicationId: ppdb1.id,
          docType,
          fileKey: saved.fileKey,
          fileName,
          mimeType: "image/png",
          sizeBytes: saved.sizeBytes,
          status: "PENDING",
        },
      });
    }
  }

  const existingPpdb2Docs = await prisma.ppdbDocument.count({
    where: { applicationId: ppdb2.id },
  });
  if (existingPpdb2Docs === 0) {
    for (const [docType, fileName] of [
      ["IJAZAH", "ijazah-sd-nabila.png"],
      ["KK", "kk-nabila.png"],
      ["RAPOR_MUTASI", "surat-mutasi-nabila.png"],
    ] as const) {
      const saved = await savePrivateFile({
        folder: `ppdb/${ppdb2.regCode}`,
        originalName: fileName,
        mimeType: "image/png",
        buffer: samplePngBuffer,
      });
      await prisma.ppdbDocument.create({
        data: {
          applicationId: ppdb2.id,
          docType,
          fileKey: saved.fileKey,
          fileName,
          mimeType: "image/png",
          sizeBytes: saved.sizeBytes,
          status: "VALID",
        },
      });
    }
  }

  // Digital Documents for /verifikasi & Kepala PKBM approval
  await prisma.digitalDocument.upsert({
    where: { verifyCode: "TM-2026-AKTIF-001" },
    update: {},
    create: {
      docType: "SURAT_AKTIF",
      docNumber: "042/PKBM-TM/XII/2026",
      verifyCode: "TM-2026-AKTIF-001",
      title: "Surat Keterangan Aktif Belajar — Paket C",
      recipientName: "Dimas Pratama",
      recipientNisn: "0048129301",
      programName: "Program Paket C (Setara SMA) — Fase F",
      academicPeriod: "Semester Ganjil 2026/2027",
      status: "VALID",
      approvedBy: kepalaUser.name,
      approvedAt: new Date("2026-12-05T10:15:00+07:00"),
    },
  });

  await prisma.digitalDocument.upsert({
    where: { verifyCode: "TM-2026-RAPOR-002" },
    update: {},
    create: {
      docType: "RAPOR",
      docNumber: "043/PKBM-TM/RPR/XII/2026",
      verifyCode: "TM-2026-RAPOR-002",
      title: "E-Rapor Kesetaraan Semester Ganjil — Paket B",
      recipientName: "Siti Rahmawati",
      recipientNisn: "0109283745",
      programName: "Program Paket B (Setara SMP) — Fase D",
      academicPeriod: "Semester Ganjil 2026/2027",
      status: "PENDING_APPROVAL",
    },
  });

  // News & Announcements
  const newsData = [
    {
      slug: "pendaftaran-ppdb-paket-b-c-2026-2027",
      title: "Dibuka! PPDB Pendidikan Kesetaraan Paket B & C Tahun Ajaran 2026/2027",
      category: "PENGUMUMAN",
      excerpt:
        "Tersedia jalur Gratis Subsidi BOP (usia < 21 tahun) dan Kelas Pekerja Fleksibel Blended Learning. Daftar 100% online.",
      content:
        "PKBM Tunas Mandiri resmi membuka Penerimaan Peserta Didik Baru (PPDB) Gelombang 1 untuk Program Paket B (setara SMP) dan Paket C (setara SMA). Calon warga belajar dapat mengunggah berkas persyaratan secara daring dan memantau status verifikasi secara real-time melalui website ini.",
      publishedAt: new Date("2026-12-01T08:00:00+07:00"),
    },
    {
      slug: "panen-karya-p5-desain-umkm-warga-belajar",
      title: "Panen Karya P5: 35 Warga Belajar Paket C Bantu Rebranding UMKM Lokal",
      category: "KEGIATAN_P5",
      excerpt:
        "Melalui mata pelajaran Pemberdayaan & Keterampilan, warga belajar menghasilkan katalog digital dan kemasan produk bagi 12 pelaku usaha sekitar.",
      content:
        "Sebagai wujud implementasi Kurikulum Merdeka Kesetaraan, warga belajar Fase F mempresentasikan proyek desain grafis dan strategi pemasaran digital yang langsung digunakan oleh pelaku UMKM kuliner dan kerajinan di Kecamatan Cibeunying.",
      publishedAt: new Date("2026-11-22T14:00:00+07:00"),
    },
    {
      slug: "jadwal-simulasi-ujian-kesetaraan-cbt",
      title: "Jadwal Simulasi Ujian Pendidikan Kesetaraan (UPK) Berbasis CBT",
      category: "BERITA",
      excerpt:
        "Warga belajar tingkat akhir kelas 9 Paket B dan kelas 12 Paket C wajib mengikuti simulasi CBT soal tipe AKM pada pekan ketiga Desember.",
      content:
        "Simulasi dilaksanakan secara daring melalui portal LMS PKBM agar warga belajar terbiasa dengan tipe soal Pilihan Ganda Kompleks, Isian Singkat, dan Uraian sebelum pelaksanaan UPK resmi.",
      publishedAt: new Date("2026-11-15T09:30:00+07:00"),
    },
  ];

  for (const post of newsData) {
    await prisma.newsPost.upsert({
      where: { slug: post.slug },
      update: post,
      create: post,
    });
  }

  // FAQs
  const faqs = [
    {
      orderIndex: 1,
      question: "Apakah ijazah Paket B dan Paket C dari PKBM ini diakui resmi oleh negara?",
      answer:
        "Ya, 100% resmi dan setara dengan SMP/SMA reguler. PKBM Tunas Mandiri memiliki NPSN aktif (P9984210), terakreditasi A oleh BAN-PDM, dan seluruh warga belajar didaftarkan ke Dapodik Kemendikdasmen sehingga memiliki NISN dan ijazah sah untuk kuliah (PTN/PTS), melamar kerja, maupun seleksi instansi.",
    },
    {
      orderIndex: 2,
      question: "Apakah saya bisa mengikuti Paket B atau Paket C sambil bekerja?",
      answer:
        "Sangat bisa. Kami menggunakan sistem Blended Learning berbasis Satuan Kredit Kompetensi (SKK). Materi modul bisa dipelajari kapan saja lewat HP, tutorial daring diadakan malam hari, dan sesi tatap muka/praktik tersedia di akhir pekan.",
    },
    {
      orderIndex: 3,
      question: "Siapa saja yang berhak mendapatkan jalur Gratis (Subsidi BOP)?",
      answer:
        "Warga belajar usia sekolah (di bawah 21 tahun) yang melengkapi berkas NIK/KK dan memenuhi kuota Bantuan Operasional Penyelenggaraan (BOP) Kesetaraan dari pemerintah dibebaskan dari biaya SPP bulanan.",
    },
    {
      orderIndex: 4,
      question: "Apakah siswa pindahan dari SMP/SMA formal harus mengulang dari kelas awal?",
      answer:
        "Tidak perlu mengulang dari awal selama membawa Rapor lengkap dan Surat Pindah/Mutasi dari sekolah asal yang tercatat di Dapodik. Operator kami akan membantu penempatan fase/tingkat lanjutan.",
    },
    {
      orderIndex: 5,
      question: "Apa saja syarat dokumen untuk mendaftar PPDB Online?",
      answer:
        "Siapkan foto/scan: Ijazah jenjang sebelumnya (SD/MI untuk Paket B; SMP/MTs untuk Paket C) atau SKL, Kartu Keluarga (KK), Akta Kelahiran, KTP (orang tua atau peserta jika ≥ 17 tahun), Pas Foto terbaru, serta Rapor/Surat Mutasi khusus pindahan.",
    },
  ];

  for (const faq of faqs) {
    const existing = await prisma.faqItem.findFirst({
      where: { question: faq.question },
    });
    if (!existing) {
      await prisma.faqItem.create({ data: faq });
    }
  }

  console.log("Seed selesai!", {
    admin: adminUser.email,
    kepala: kepalaUser.email,
    tutor: tutorUser1.email,
    siswa: siswaUser1.email,
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
