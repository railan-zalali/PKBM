# Product Requirements Document (PRD)
# Website Lembaga & Learning Management System (LMS) PKBM — Pendidikan Kesetaraan Paket B & Paket C

| Atribut | Detail |
| :--- | :--- |
| **Versi Dokumen** | 1.0 (Final Draft Hasil Discovery) |
| **Tanggal** | 10 Desember 2026 |
| **Skala Sistem** | Single PKBM (Single-Tenant), Arsitektur Siap Ekspansi Program |
| **Model Pembelajaran** | Blended Learning (Tatap Muka, Tutorial, dan Mandiri Daring) |
| **Jenjang Fokus (Fase 1)** | Paket B (Setara SMP — Fase D) & Paket C (Setara SMA — Fase E & F) |
| **Tech Stack Acuan** | Next.js (App Router, TypeScript), Tailwind CSS, PostgreSQL, Prisma ORM, Cloudflare R2 / S3, PWA |
| **Arah UI/UX** | Modern Institutional, Ramah Remaja & Dewasa, Mobile-First, Low-Bandwidth Friendly |

---

## 1. Ringkasan Eksekutif & Visi Produk

### 1.1 Latar Belakang
**PKBM (Pusat Kegiatan Belajar Masyarakat)** adalah satuan pendidikan nonformal resmi di bawah naungan Kementerian Pendidikan Dasar dan Menengah (Kemendikdasmen) yang menyelenggarakan **Pendidikan Kesetaraan** Paket B (setara SMP) dan Paket C (setara SMA). Berbeda dengan sekolah formal reguler, warga belajar PKBM memiliki profil yang sangat heterogen: mulai dari siswa usia sekolah (homeschooling/putus sekolah) hingga pekerja dewasa yang membutuhkan fleksibilitas waktu belajar tanpa mengorbankan legalitas ijazah.

Di lapangan, mayoritas PKBM menghadapi empat tantangan utama:
1. **Krisis Kepercayaan Publik:** Calon peserta dan orang tua sering ragu membedakan PKBM resmi (memiliki NPSN, terakreditasi BAN-PDM, terdaftar Dapodik) dengan lembaga tidak resmi.
2. **Administrasi PPDB & Dapodik yang Manual:** Pengumpulan berkas syarat (Ijazah, KK, Akta, KTP, Pas Foto) via WhatsApp membuat data tercecer dan menyulitkan Operator PKBM saat menginput ke Dapodik.
3. **Pembelajaran Blended & Pelacakan SKK Tidak Terintegrasi:** Materi, absensi tatap muka/tutorial/mandiri, tugas, dan ujian (termasuk persiapan Ujian Pendidikan Kesetaraan/UPK) sering tersebar di grup WhatsApp, Google Form, dan lembar kertas sehingga perhitungan **SKK (Satuan Kredit Kompetensi)** sulit dipantau.
4. **Hambatan Perangkat & Akses:** Banyak warga belajar mengakses materi pada malam hari setelah bekerja menggunakan ponsel Android kelas menengah dan jaringan internet yang tidak selalu stabil.

### 1.2 Visi Produk
Membangun satu platform web terpadu yang menggabungkan **Website Profil Lembaga yang Kredibel (Trust-First)**, **Sistem PPDB Online & Administrasi SPP/BOP**, serta **LMS + CBT Ringan berbasis Kurikulum Merdeka Kesetaraan** yang cepat, ringan di perangkat seluler, dan langsung mendukung operasional Operator Dapodik serta akreditasi BAN-PDM.

### 1.3 Target Keberhasilan (KPI)
- **Konversi & Kemudahan PPDB:** ≥ 80% pendaftaran calon warga belajar masuk lengkap beserta unggahan dokumen melalui formulir online (mengurangi input manual dari chat).
- **Efisiensi Operator:** Pengurangan ≥ 50% waktu rekap data untuk input Dapodik dan penyusunan E-Rapor Kesetaraan berkat ekspor Excel/CSV dan generator PDF.
- **Keterlibatan Belajar (LMS):** ≥ 75% warga belajar aktif menyelesaikan modul dan tugas tepat waktu di tiap semester melalui akses mobile/PWA.
- **Performa Teknis (Low-Bandwidth):** First Contentful Paint (FCP) < 2,0 detik pada jaringan 4G lambat / 3G cepat; skor Lighthouse Mobile Performance ≥ 85 dan Accessibility ≥ 95.

---

## 2. Riset Domain PKBM & Aturan Bisnis Pendidikan Kesetaraan

Agar sistem benar-benar sesuai regulasi dan budaya kerja PKBM di Indonesia (bukan sekadar tiruan sekolah formal), seluruh terminologi dan aturan bisnis berikut menjadi standar wajib di dalam aplikasi:

| Istilah Sekolah Formal | Terminologi Resmi PKBM (Wajib di UI/DB) | Catatan Implementasi |
| :--- | :--- | :--- |
| Siswa / Murid | **Warga Belajar** | Usia heterogen (remaja & dewasa). Profil menyimpan NISN, NIK, status jalur biaya (BOP/Mandiri). |
| Guru | **Tutor** | Mengampu mata pelajaran sekaligus fasilitator andragogi & pendamping P5/Keterampilan. |
| Kelas | **Rombongan Belajar (Rombel)** | Dikelompokkan per Program, Fase, dan Tingkat/Semester (mis. Paket B Fase D - Kelas 8A). |
| Jam Pelajaran Murni | **SKK (Satuan Kredit Kompetensi)** | Satuan beban belajar pendidikan kesetaraan yang bisa dipenuhi secara blended. |
| Ekstrakurikuler | **Pemberdayaan & Keterampilan / P5** | Kelompok mata pelajaran wajib Kurikulum Merdeka Kesetaraan (vokasi/life skills + Projek Profil Pelajar Pancasila). |
| Ujian Sekolah | **Ujian Modul / PTS / PAS / UPK** | Mendukung soal tipe AKM (PG, PG Kompleks, Isian Singkat, Esai). |

### 2.1 Aturan Struktur Kurikulum Merdeka Kesetaraan
1. **Jenjang & Fase (Fase 1):**
   - **Paket B (Setara SMP):** Fase D (Tingkat/Kelas 7, 8, 9). Durasi **1 JP = 40 menit**.
   - **Paket C (Setara SMA):** Fase E (Tingkat/Kelas 10) dan Fase F (Tingkat/Kelas 11, 12 — mendukung mata pelajaran pilihan/peminatan). Durasi **1 JP = 45 menit**.
   - *Ekstensibilitas:* Entitas `Program` didesain generik agar di Fase 2 dapat langsung menambah **Paket A (Setara SD — Fase A/B/C)** atau **Program Kursus/Vokasi** tanpa mengubah skema inti.
2. **Kelompok Mata Pelajaran:**
   - **Kelompok Mata Pelajaran Umum** (Pendidikan Agama, PPKn/Pendidikan Pancasila, Bahasa Indonesia, Matematika, Bahasa Inggris, IPA/IPS atau mapel pilihan Fase F, dll.).
   - **Kelompok Pemberdayaan dan Keterampilan** berbasis Profil Pelajar Pancasila (P5 & keterampilan lokal/kerja).
3. **Konversi Beban Belajar SKK (Blended Learning):**
   - **1 SKK** setara dengan:
     - **1 JP Tatap Muka**, ATAU
     - **2 JP Tutorial** (bimbingan langsung/daring terjadwal), ATAU
     - **3 JP Kegiatan Mandiri** (akses modul daring, tugas mandiri, kuis).
   - Sistem mencatat log durasi/aktivitas pada masing-masing moda sehingga Tutor dan Kepala PKBM dapat melihat persentase ketercapaian SKK per warga belajar per mata pelajaran.
4. **Jalur Pembiayaan Warga Belajar:**
   - **Subsidi BOP Kesetaraan (Gratis):** Umumnya untuk warga belajar usia sekolah (< 21 tahun) sesuai kebijakan pemerintah & kuota lembaga.
   - **Mandiri / Berbayar:** Warga belajar dewasa/pekerja atau program khusus dengan tagihan pendaftaran & SPP bulanan/per semester.
5. **Legalitas & Kepercayaan Publik:**
   - Menampilkan secara transparan **NPSN (Nomor Pokok Sekolah Nasional)**, **Sertifikat/Peringkat Akreditasi BAN-PDM**, **SK Izin Operasional**, serta penegasan bahwa pendidikan kesetaraan ditempuh secara berjenjang dan terdaftar resmi di **Dapodik**.

---

## 3. Persona Pengguna & Matriks Hak Akses (RBAC)

### 3.1 Lima Peran Fase 1
1. **Pengunjung Publik / Calon Warga Belajar (Guest):** Mencari informasi legalitas, biaya, jadwal belajar, mendaftar PPDB online, melacak status pendaftaran, dan memverifikasi keaslian dokumen PKBM via QR Code.
2. **Warga Belajar (Student):** Mengakses modul belajar, mengikuti jadwal tatap muka/daring (link Zoom/GMeet), mengisi presensi, berdiskusi, mengumpulkan tugas/P5, mengerjakan CBT, memantau nilai/SKK, mengunduh E-Rapor & Surat Keterangan, serta mengunggah bukti bayar SPP.
3. **Tutor (Teacher & Wali Rombel):** Menyusun modul, membagikan jadwal/link kelas, mengelola presensi blended, mengoreksi tugas/esai, membuat bank soal & ujian CBT, mengelola nilai mapel/SKK/P5, dan (khusus Wali Rombel) mengisi catatan sikap/kenaikan kelas di E-Rapor.
4. **Admin / Operator PKBM (Staff/Operator):** Mengelola konten website publik (CMS), memverifikasi pendaftaran & berkas PPDB, mengatur tahun ajaran/kurikulum/rombel, memverifikasi bukti transfer SPP/status BOP, menerbitkan surat digital, mengekspor data format bantu Dapodik, dan mengelola akun pengguna.
5. **Kepala PKBM (Principal/Executive):** Memantau dashboard eksekutif (jumlah warga belajar aktif, rasio kelulusan/progres SKK, arus kas SPP & serapan BOP), menyetujui & menandatangani digital (QR) E-Rapor serta Surat Keterangan/SKL, dan mengunduh laporan kesiapan akreditasi.

*(Catatan Fase 2: Peran ke-6 **Orang Tua/Wali** akan ditambahkan untuk pemantauan real-time. Di Fase 1, orang tua menerima E-Rapor PDF yang dibagikan warga belajar/admin.)*

### 3.2 Matriks Hak Akses (RBAC)

| Modul / Fitur | Publik | Warga Belajar | Tutor | Admin / Operator | Kepala PKBM |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Website Profil, Program, Berita, FAQ | Baca | Baca | Baca | CRUD (CMS) | Baca |
| PPDB Online & Lacak Status | Daftar & Lacak | - | - | Verifikasi & Terima | Pantau Statistik |
| Verifikasi Dokumen (QR / No. Surat) | Cek Publik | Cek Publik | Cek Publik | Terbitkan & Cabut | Setujui & TTD QR |
| Kelas, Modul & Diskusi LMS | - | Baca & Diskusi | CRUD (Mapel Ampuan) | Kelola Semua | Pantau (Read-only) |
| Jadwal & Presensi Blended (SKK) | - | Lihat & Check-in | Buat & Rekap | Kelola Semua | Pantau Rekap |
| Tugas, Projek P5 & Ujian CBT | - | Kerjakan & Submit | Buat & Nilai | Pantau & Reset Sesi | Pantau Rekap |
| Nilai & E-Rapor Kesetaraan PDF | - | Lihat & Unduh | Input Nilai & Catatan | Generate & Distribusi | Approval & TTD QR |
| Keuangan (Tagihan SPP & Jalur BOP) | - | Lihat & Upload Bukti | - | Buat Tagihan & Verifikasi | Pantau Laporan Kas |
| Ekspor Data Bantu Dapodik (Excel/CSV) | - | - | - | Ekspor | Ekspor |
| Manajemen Akun, Rombel & Pengaturan | - | Edit Profil Sendiri | Edit Profil Sendiri | CRUD Penuh | Pantau & Audit Log |

---

## 4. Arsitektur Informasi & Daftar Lengkap Menu (Sitemap)

Berikut adalah pemetaan menyeluruh seluruh menu untuk **Website Lembaga Publik** dan **4 Portal Internal (LMS & Manajemen PKBM)**.

### 4.1 Peta Navigasi Tingkat Atas (Mermaid Sitemap)

```mermaid
flowchart TD
    Root["Platform Web & LMS PKBM"]

    Root --> Pub["A. Website Publik Lembaga"]
    Root --> Auth["Login Portal Terpadu"]

    Pub --> P1["Beranda"]
    Pub --> P2["Profil & Legalitas"]
    Pub --> P3["Program Pendidikan"]
    Pub --> P4["PPDB Online & Lacak Status"]
    Pub --> P5["Berita, Artikel & Galeri"]
    Pub --> P6["Verifikasi Dokumen (QR)"]
    Pub --> P7["FAQ & Kontak"]

    Auth --> WB["B. Portal Warga Belajar"]
    Auth --> TT["C. Portal Tutor"]
    Auth --> AD["D. Portal Admin / Operator"]
    Auth --> KP["E. Portal Kepala PKBM"]

    WB --> WB1["Dashboard Belajar"]
    WB --> WB2["Kelas & Modul Saya"]
    WB --> WB3["Jadwal & Presensi"]
    WB --> WB4["Tugas & Projek P5"]
    WB --> WB5["Ujian Online (CBT)"]
    WB --> WB6["Nilai, SKK & E-Rapor"]
    WB --> WB7["Administrasi SPP / BOP"]
    WB --> WB8["Surat & Dokumen"]

    TT --> TT1["Dashboard Tutor"]
    TT --> TT2["Rombel & Mapel Ampuan"]
    TT --> TT3["Modul & Forum Diskusi"]
    TT --> TT4["Jadwal & Presensi SKK"]
    TT --> TT5["Tugas, P5 & Penilaian"]
    TT --> TT6["Bank Soal & Ujian CBT"]
    TT --> TT7["Rekap Nilai & Wali Rombel"]

    AD --> AD1["Dashboard Operasional"]
    AD --> AD2["PPDB & Verifikasi Berkas"]
    AD --> AD3["Data Induk & Rombel"]
    AD --> AD4["Manajemen Keuangan SPP/BOP"]
    AD --> AD5["E-Rapor & Surat Digital"]
    AD --> AD6["Ekspor Bantu Dapodik"]
    AD --> AD7["CMS Website Publik"]
    AD --> AD8["Pengaturan & Pengguna"]

    KP --> KP1["Dashboard Eksekutif"]
    KP --> KP2["Monitoring Akademik & SKK"]
    KP --> KP3["Ringkasan Keuangan"]
    KP --> KP4["Approval Rapor & Surat"]
    KP --> KP5["Laporan Akreditasi"]
```

---

### 4.2 A. Daftar Menu Website Lembaga Publik (Trust-First & Konversi PPDB)

Header navigasi dijaga maksimal **6 item utama + 2 tombol CTA** (`Daftar PPDB` dan `Masuk LMS`) agar bersih di desktop dan rapi dalam drawer di mobile.

1. **Beranda (`/`)**
   - Hero section yang langsung menegaskan legalitas (*Terdaftar Dapodik*, *NPSN*, *Akreditasi BAN-PDM*) dan fleksibilitas (*Cocok untuk Usia Sekolah & Pekerja*) dengan CTA utama **Daftar PPDB Online** dan **Konsultasi WhatsApp**.
   - Ringkasan 2 Program Unggulan (Paket B & Paket C) beserta durasi, sistem Blended, dan jalur biaya (BOP Gratis / Mandiri).
   - Alur Pendaftaran Ringkas (4 langkah).
   - Statistik Lembaga (Jumlah Warga Belajar Aktif, Alumni, Tutor, Peringkat Akreditasi).
   - Testimoni Warga Belajar & Alumni (yang berhasil kuliah/bekerja dengan ijazah kesetaraan).
   - 3 Berita/Pengumuman Terbaru & Galeri Singkat Kegiatan (Tatap Muka, Ujian, Keterampilan/P5).
2. **Profil & Legalitas (`/profil`)** *(Sub-menu / Section)*
   - Sejarah, Visi, Misi, dan Struktur Pengurus PKBM.
   - **Pusat Legalitas & Transparansi:** Nomor NPSN (dengan tautan referensi Kemendikdasmen), SK Izin Operasional, Sertifikat Akreditasi BAN-PDM (preview/unduh), dan status keaktifan Dapodik.
   - Profil Tutor & Tenaga Kependidikan.
   - Sarana & Prasarana (ruang belajar tatap muka, lab komputer/keterampilan, lokasi Google Maps).
3. **Program Pendidikan (`/program`)** *(Sub-menu)*
   - **Paket B (Setara SMP — Fase D):** Deskripsi, daftar mata pelajaran Umum + Pemberdayaan & Keterampilan, mekanisme belajar Blended & SKK, syarat usia/ijazah, proyeksi kelulusan.
   - **Paket C (Setara SMA — Fase E & F):** Deskripsi, daftar mapel Umum, pilihan peminatan Fase F, Pemberdayaan & Keterampilan/P5, syarat kelulusan & peluang lanjut kuliah/kerja.
   - **Sistem Pembelajaran Blended & Jadwal Umum:** Penjelasan Tatap Muka, Tutorial, Mandiri di LMS, dan jadwal kelas reguler vs kelas pekerja (akhir pekan/malam).
   - **Rincian Biaya & Subsidi BOP:** Transparansi syarat jalur Gratis (BOP) vs jalur Mandiri/Berbayar.
4. **PPDB Online (`/ppdb`)** *(Sub-menu)*
   - **Info & Syarat Pendaftaran:** Daftar berkas wajib Paket B & Paket C (Ijazah/SKL, KK, Akta, KTP, Pas Foto, Rapor/Surat Mutasi jika pindahan), alur seleksi, dan jadwal gelombang.
   - **Formulir Pendaftaran Online:** Multi-step form + upload dokumen langsung dari kamera HP/galeri.
   - **Lacak Status Pendaftaran (`/ppdb/lacak`):** Cek progres verifikasi berkas & status diterima menggunakan Nomor Pendaftaran + Tanggal Lahir/NIK (tanpa harus login dulu).
5. **Berita & Kegiatan (`/berita`)**
   - Pengumuman akademik (jadwal UPK, pembagian rapor, libur), artikel edukasi kesetaraan, dan dokumentasi kegiatan P5/keterampilan (Galeri Foto).
6. **Verifikasi Dokumen (`/verifikasi`)**
   - Halaman publik untuk memindai QR Code atau memasukkan **Nomor Surat / Kode Verifikasi** guna mengecek keaslian **Surat Keterangan Aktif**, **Surat Keterangan Lulus (SKL)**, **E-Rapor**, atau **Sertifikat Keterampilan** yang diterbitkan PKBM.
7. **FAQ & Kontak (`/kontak`)**
   - **FAQ Lengkap:** Menjawab keraguan umum masyarakat (*Apakah ijazah diakui untuk kuliah/CPNS/kerja?*, *Berapa lama masa belajar?*, *Apakah bisa sambil bekerja?*, *Bagaimana jika pindahan dari SMP/SMA formal?*).
   - Alamat, jam layanan sekretariat, peta lokasi, formulir pesan, dan **Floating/Direct Button WhatsApp Admin**.
8. **Tombol Akses Portal (`/masuk`)**
   - Halaman login tunggal (Single Entry Point) untuk Warga Belajar, Tutor, Admin/Operator, dan Kepala PKBM dengan deteksi peran otomatis.

---

### 4.3 B. Daftar Menu Portal LMS — Warga Belajar (`/siswa/...`)

Dirancang **Mobile-First** dengan *Bottom Navigation Bar* (5 item utama di HP: Beranda, Kelas, Jadwal, Ujian, Lainnya) dan *Sidebar* ringkas di desktop.

1. **Dashboard Belajar (`/siswa`)**
   - Sambutan personal, info Rombel & Semester aktif, kartu **Jadwal Terdekat** (dengan tombol langsung gabung Zoom/GMeet jika daring).
   - **Ringkasan Progres SKK & Modul** (progress bar sederhana per semester).
   - Daftar **Tugas & Ujian Mendekati Tenggat** + pengumuman penting lembaga/wali rombel.
   - Notifikasi status pembayaran SPP/BOP (jika ada tagihan jatuh tempo).
2. **Kelas & Modul Saya (`/siswa/kelas`)**
   - Daftar seluruh mata pelajaran (Umum & Pemberdayaan/Keterampilan) sesuai Rombel.
   - Di dalam tiap Mata Pelajaran (`/siswa/kelas/[mapelId]`):
     - **Daftar Modul & Materi:** Teks terstruktur, dokumen PDF (bisa dibaca inline / diunduh untuk hemat kuota), dan video pembelajaran (embed YouTube/Drive). Tombol *"Tandai Selesai Dipelajari"* mencatat aktivitas belajar mandiri (SKK).
     - **Tugas & Pengumpulan:** Upload foto/PDF/dokumen atau ketik jawaban langsung, lihat status (*Belum, Terkumpul, Dinilai*), nilai, dan komentar tutor.
     - **Forum Diskusi Mapel:** Tanya-jawab ringan berutas (thread) per modul antara warga belajar & tutor.
3. **Jadwal & Presensi (`/siswa/jadwal`)**
   - Kalender/daftar mingguan sesi **Tatap Muka**, **Tutorial**, dan **Sesi Daring** (tautan Zoom/GMeet).
   - **Check-in Presensi Mandiri/Daring:** Input kode sesi dari tutor atau konfirmasi kehadiran saat sesi dibuka.
   - Riwayat kehadiran & akumulasi jam Tatap Muka / Tutorial / Mandiri.
4. **Projek P5 & Keterampilan (`/siswa/projek`)**
   - Daftar projek Pemberdayaan/P5 semester berjalan, panduan projek, pengumpulan laporan/portofolio foto/video link, dan umpan balik tutor.
5. **Ujian Online / CBT (`/siswa/ujian`)**
   - Daftar ujian (Kuis Modul, PTS, PAS, Tryout/UPK) dengan status (*Akan Datang, Sedang Dibuka, Selesai*).
   - **Ruang Ujian CBT:** Mode fokus layar penuh, timer hitung mundur tersinkron server, navigasi nomor soal, tombol ragu-ragu, auto-save tiap jawaban, dan peringatan bila berpindah tab.
   - Ringkasan hasil ujian (sesuai pengaturan visibilitas nilai oleh tutor).
6. **Nilai, Progres SKK & E-Rapor (`/siswa/rapor`)**
   - Rekap nilai per mata pelajaran (Tugas, Kuis, Ujian, Praktik/P5) dan capaian bobot **SKK**.
   - Daftar arsip **E-Rapor Kesetaraan (PDF)** per semester yang sudah disetujui Kepala PKBM (siap unduh/cetak).
7. **Administrasi Biaya / SPP (`/siswa/keuangan`)**
   - Status jalur pembiayaan (*Bebas Biaya — Subsidi BOP* atau *Mandiri / Berbayar*).
   - Daftar tagihan pendaftaran/SPP, info nomor rekening PKBM, form **Unggah Bukti Transfer**, status verifikasi, kuitansi PDF, dan tombol **Konfirmasi via WhatsApp**.
8. **Dokumen & Surat Keterangan (`/siswa/dokumen`)**
   - Unduh **Kartu Pelajar / Kartu Warga Belajar Digital**, **Surat Keterangan Aktif Belajar (PDF + QR)**, dan **SKL** (jika sudah lulus).
   - Menu pengajuan permintaan surat ke Admin.
9. **Profil & Akun (`/siswa/profil`)**
   - Data diri (NISN, NIK, biodata Dapodik — *read-only* untuk field terverifikasi agar tidak merusak data Dapodik, dengan tombol *Ajukan Koreksi Data*), ubah password, dan pengaturan instalasi PWA.

---

### 4.4 C. Daftar Menu Portal LMS — Tutor (`/tutor/...`)

1. **Dashboard Tutor (`/tutor`)**
   - Jadwal mengajar hari ini/minggu ini, daftar tugas & jawaban esai CBT yang menunggu koreksi, dan ringkasan keaktifan warga belajar di kelas ampuan.
2. **Kelas & Rombel Ampuan (`/tutor/kelas`)**
   - Daftar kombinasi Rombel × Mata Pelajaran yang diampu.
   - Daftar warga belajar di kelas tersebut beserta persentase penyelesaian modul dan kehadiran.
3. **Manajemen Modul & Forum (`/tutor/modul`)**
   - Buat/edit/susun urutan Modul per Bab/Topik, atur target SKK modul, unggah lampiran PDF, sematkan link video YouTube/Google Drive, jadwalkan publikasi (Draft/Terbit), dan kelola Forum Diskusi.
4. **Jadwal & Presensi Blended (`/tutor/presensi`)**
   - Buat sesi kelas (pilih jenis: **Tatap Muka**, **Tutorial**, atau **Mandiri**, serta durasi JP dan link Zoom/GMeet jika daring).
   - Generate **Kode Presensi Sesi** (berbatas waktu) atau isi presensi manual (Hadir, Izin, Sakit, Alpha) dan otomatis mengonversi ke catatan SKK.
5. **Tugas & Projek P5 (`/tutor/tugas`)**
   - Buat penugasan/projek P5 dengan tenggat waktu & rubrik sederhana.
   - Antarmuka **Penilaian Cepat (Quick Grader):** Preview PDF/foto kiriman warga belajar berdampingan dengan form input nilai dan catatan umpan balik.
6. **Bank Soal & Ujian CBT (`/tutor/ujian`)**
   - **Bank Soal:** Kelola soal per mapel & tingkat kesulitan dengan tipe **Pilihan Ganda**, **Pilihan Ganda Kompleks (AKM)**, **Isian Singkat**, dan **Esai** (mendukung gambar/rumus sederhana).
   - **Jadwal & Pengaturan Ujian:** Pilih soal/acak soal & opsi, atur durasi, waktu buka-tutup, batas pelanggaran pindah tab, dan token ujian (opsional).
   - **Monitoring Ujian Live & Koreksi Esai:** Lihat status peserta (*Mengerjakan, Selesai, Jumlah Peringatan Pindah Tab*), koreksi soal esai, dan publikasi nilai.
7. **Rekap Nilai & SKK (`/tutor/nilai`)**
   - Tabel rekap nilai akhir per mapel (komposisi bobot Tugas, Kuis/Ujian, Praktik/P5 dapat dikonfigurasi) beserta indikator ketercapaian SKK dan deskripsi capaian kompetensi untuk E-Rapor.
8. **Menu Wali Rombel (`/tutor/wali-rombel`)** *(Tampil khusus jika Tutor ditugaskan sebagai Wali Rombel)*
   - Pantau rekap ketuntasan seluruh mapel warga belajar di rombelnya, input catatan Wali Rombel & presensi akhir semester, serta ajukan draf E-Rapor ke Admin/Kepala PKBM.

---

### 4.5 D. Daftar Menu Portal Admin / Operator PKBM (`/admin/...`)

1. **Dashboard Operasional (`/admin`)**
   - Ringkasan antrean aksi hari ini: pendaftar PPDB baru menunggu verifikasi, bukti transfer SPP menunggu konfirmasi, pengajuan surat keterangan, dan grafik statistik warga belajar aktif (Paket B vs Paket C, BOP vs Mandiri).
2. **PPDB & Verifikasi Berkas (`/admin/ppdb`)**
   - Pengaturan Gelombang PPDB (buka/tutup, kuota, pesan instruksi).
   - Daftar pendaftar dengan filter status (*Baru, Perlu Perbaikan Berkas, Terverifikasi, Diterima, Ditolak*).
   - Halaman review berkas side-by-side (preview Ijazah, KK, Akta, KTP, Pas Foto), catatan revisi berkas, tombol **Kirim Info via WhatsApp**, dan aksi **Konversi ke Warga Belajar Aktif** (otomatis membuat akun LMS & memasukkan ke Rombel).
3. **Data Induk Akademik (`/admin/akademik`)**
   - **Tahun Ajaran & Semester** (aktif/arsip).
   - **Program & Kurikulum:** Paket B (Fase D) & Paket C (Fase E/F) + struktur siap tambah Paket A/Kursus, daftar Mata Pelajaran (Umum & Pemberdayaan/P5) beserta target SKK per semester.
   - **Manajemen Rombel:** Buat rombel, tetapkan Wali Rombel, distribusi warga belajar (termasuk proses naik tingkat/kelulusan), dan pemetaan Tutor pengampu mapel.
   - **Direktori Warga Belajar & Tutor:** CRUD profil lengkap sesuai kolom standar Dapodik (NIK, NISN, tempat/tanggal lahir, nama ibu kandung, alamat, jalur biaya BOP/Mandiri, status aktif/mutasi/lulus).
4. **Keuangan — SPP & Jalur BOP (`/admin/keuangan`)**
   - Pengaturan tarif pendaftaran & SPP per program/kategori, serta penetapan penerima **Subsidi BOP (Gratis)**.
   - Generate tagihan bulanan/semester massal untuk warga belajar jalur Mandiri.
   - Antrean **Verifikasi Bukti Transfer** (preview gambar struk, tombol Setujui/Tolak dengan alasan, terbit kuitansi otomatis).
   - Rekap pembayaran & tunggakan per rombel/bulan (ekspor Excel).
5. **E-Rapor & Surat Digital (`/admin/dokumen`)**
   - Pantau kelengkapan input nilai tutor per rombel, kompilasi draf **E-Rapor Kesetaraan**, dan kirim ke antrean approval Kepala PKBM.
   - Penerbitan **Surat Keterangan Aktif**, **Surat Keterangan Lulus (SKL)**, dan **Sertifikat Keterampilan** dengan penomoran otomatis dan QR Code verifikasi.
6. **Ekspor Data Bantu Dapodik (`/admin/dapodik`)**
   - Generator file **Excel (.xlsx) / CSV** dengan kolom yang sudah dipetakan rapi mengikuti format formulir Dapodik:
     - Ekspor Data Peserta Didik Baru (F-PD).
     - Ekspor Data Rombongan Belajar & Anggota Rombel.
     - Ekspor Rekap Nilai & Kelulusan per Semester.
   - Checklist validasi kelengkapan field wajib Dapodik (menandai warga belajar yang belum melengkapi NIK/NISN/nama ibu kandung sebelum ekspor).
7. **CMS Website Publik (`/admin/cms`)**
   - Kelola Profil Lembaga (NPSN, nomor SK, upload sertifikat Akreditasi BAN-PDM, visi-misi, struktur, kontak & nomor WhatsApp).
   - Kelola Halaman Program & Biaya, Berita/Artikel, Galeri Kegiatan, Testimoni Alumni, dan FAQ.
8. **Pengaturan Sistem & Pengguna (`/admin/pengaturan`)**
   - Manajemen akun & reset password, bobot penilaian default, template kop surat & tanda tangan, dan **Audit Log** aktivitas penting.

---

### 4.6 E. Daftar Menu Portal Kepala PKBM (`/kepala/...`)

1. **Dashboard Eksekutif (`/kepala`)**
   - KPI menyeluruh: total warga belajar aktif (Paket B & Paket C), rasio ketuntasan SKK, tingkat kehadiran rata-rata, tingkat kelulusan, dan ringkasan penerimaan SPP vs kuota BOP.
2. **Monitoring Akademik & Progres SKK (`/kepala/akademik`)**
   - Tinjauan progres pengajaran per Tutor (kelengkapan modul & penilaian) dan per Rombel (rata-rata nilai, capaian SKK, daftar warga belajar berisiko tertinggal).
3. **Ringkasan Keuangan (`/kepala/keuangan`)**
   - Laporan pemasukan SPP bulanan/tahunan, rekap tunggakan, dan rekap jumlah penerima manfaat BOP (read-only + unduh PDF/Excel).
4. **Approval E-Rapor & Surat Digital (`/kepala/approval`)**
   - Antrean persetujuan batch untuk **E-Rapor per Rombel** serta **SKL / Surat Keterangan**.
   - Sekali klik **Setujui & Bubuhkan Tanda Tangan QR**: dokumen terkunci (immutable), status berubah *Sah*, dan langsung dapat diverifikasi di halaman publik `/verifikasi`.
5. **Laporan Mutu & Kesiapan Akreditasi (`/kepala/laporan`)**
   - Rekap dokumen pendukung akreditasi BAN-PDM (statistik lulusan, kualifikasi tutor, keterlaksanaan modul & evaluasi, keterlibatan P5/keterampilan) siap unduh PDF/Excel.

---

## 5. Alur Inti & Spesifikasi Fungsional Rinci

### 5.1 Alur End-to-End Warga Belajar (User Journey)

```mermaid
sequenceDiagram
    actor CWB as Calon Warga Belajar
    participant Web as Website & PPDB
    participant Adm as Admin / Operator
    participant LMS as Portal LMS & CBT
    participant Kep as Kepala PKBM

    CWB->>Web: Cek Legalitas (NPSN/Akreditasi) & Daftar PPDB + Upload Berkas
    Web-->>CWB: Berikan Nomor Pendaftaran (untuk Lacak Status)
    Adm->>Web: Verifikasi Berkas (Ijazah, KK, Akta, KTP) & Tetapkan Jalur (BOP/Mandiri)
    Adm->>LMS: Terima & Masukkan ke Rombel (Akun LMS Aktif)
    CWB->>LMS: Login, Akses Modul, Presensi Blended (SKK), Tugas/P5 & Ujian CBT
    LMS->>Adm: Rekap Nilai, SKK & Ekspor Excel Bantu Dapodik
    Adm->>Kep: Ajukan Draf E-Rapor / SKL
    Kep->>LMS: Setujui & Terbitkan PDF Bertanda Tangan QR
    CWB->>LMS: Unduh E-Rapor / SKL (Bisa Dicek Publik di /verifikasi)
```

### 5.2 Spesifikasi Modul Kunci & Acceptance Criteria

#### A. PPDB Online & Lacak Status
- **Formulir Bertahap (4 Langkah):** (1) Pilih Program (Paket B/C, Baru/Pindahan) & Jalur Biaya (Ajukan BOP / Mandiri), (2) Biodata sesuai KK/Akta (termasuk NIK, NISN jika ada, Nama Ibu Kandung untuk kesiapan Dapodik), (3) Kontak & Data Wali/Pekerjaan, (4) Unggah Berkas Syarat (kompresi gambar otomatis di browser sebelum upload agar hemat kuota).
- **Acceptance Criteria:**
  - Berkas wajib divalidasi ukuran (maks 2 MB/file pasca-kompresi) dan format (JPG/PNG/PDF).
  - Setelah submit, pendaftar mendapat kode unik (mis. `PPDB-2026-0042`) dan tombol langsung konfirmasi ke WhatsApp Admin dengan pesan terisi otomatis.
  - Jika Admin menandai berkas kurang/buram (*Perlu Perbaikan*), pendaftar dapat mengunggah ulang hanya file yang bermasalah melalui halaman `/ppdb/lacak`.

#### B. LMS Blended & Kalkulasi SKK
- **Tipe Aktivitas:** Modul Daring (Mandiri), Sesi Tutorial (Daring/Tatap Muka), Sesi Tatap Muka.
- **Aturan Kalkulasi SKK:**
  - Setiap sesi kelas mencatat `mode` (`TATAP_MUKA` | `TUTORIAL` | `MANDIRI`) dan `duration_jp`.
  - Bobot SKK diperoleh dari rumus standar kesetaraan: `SKK = (JP_TatapMuka / 1) + (JP_Tutorial / 2) + (JP_Mandiri / 3)`.
  - Admin dapat mengatur target SKK per mapel per semester sesuai Kurikulum Merdeka PKBM.
- **Acceptance Criteria:**
  - Warga belajar bisa menandai modul selesai hanya setelah membuka halaman modul.
  - Video pembelajaran menggunakan *lazy-loaded embed* (YouTube/Google Drive) — tidak menghosting file video besar di server utama untuk menjaga biaya & bandwidth.

#### C. Ujian Online (CBT Ringan — Standar AKM & UPK)
- **Tipe Soal:** Pilihan Ganda (1 jawaban benar), Pilihan Ganda Kompleks (banyak jawaban benar / benar-salah per pernyataan), Isian Singkat, dan Esai.
- **Keandalan & Anti-Kecurangan Ringan:**
  - **Timer Server-Side:** Sisa waktu dihitung dari `started_at` di server; me-refresh browser tidak mereset timer.
  - **Auto-Save & Resilient Offline:** Setiap klik jawaban disimpan ke `localStorage` segera dan disinkronkan via debounced API; jika koneksi putus sesaat, jawaban tidak hilang dan disinkronkan saat koneksi kembali.
  - **Pengacakan:** Urutan soal dan opsi jawaban dapat diacak per peserta.
  - **Deteksi Pindah Tab (`visibilitychange` / `blur`):** Mencatat jumlah pelanggaran & timestamp ke log ujian tutor, menampilkan modal peringatan di layar peserta, dan (opsional sesuai konfigurasi tutor) mengunci/auto-submit jika melebihi batas pelanggaran.
  - **Auto-Grading:** Soal PG, PG Kompleks, dan Isian Singkat dinilai otomatis saat submit; soal Esai masuk antrean koreksi Tutor.

#### D. Manajemen Keuangan (Jalur BOP & Mandiri)
- Setiap warga belajar memiliki flag `funding_type`: `BOP_GRATIS` atau `MANDIRI_BERBAYAR`.
- Warga belajar `BOP_GRATIS` tidak dibuatkan tagihan SPP bulanan, dan halaman keuangannya menampilkan keterangan resmi bebas biaya subsidi BOP.
- Warga belajar `MANDIRI_BERBAYAR` melihat rincian tagihan, unggah foto bukti transfer, dan mendapat kuitansi PDF setelah diverifikasi Admin.

#### E. E-Rapor PDF, Surat Digital & Verifikasi QR
- **E-Rapor Kesetaraan PDF** memuat: Identitas Lembaga (NPSN & Akreditasi), Identitas Warga Belajar (NISN), Rombel/Fase/Semester, Tabel Nilai Mapel Umum + Deskripsi Kompetensi, Tabel Pemberdayaan & Keterampilan/P5, Rekap Capaian SKK, Rekap Presensi, Catatan Wali Rombel, serta blok tanda tangan Kepala PKBM lengkap dengan **QR Code**.
- **Verifikasi Publik (`/verifikasi`):** Pemindaian QR membuka URL `/verifikasi/[kode_unik]` yang menampilkan status keabsahan dokumen (*SAH / DICABUT*), nama lembaga, nomor surat/dokumen, tanggal terbit, dan nama pemilik dokumen (dengan masking data sensitif seperti NIK untuk privasi).

#### F. Ekspor Bantu Dapodik
- Validasi pra-ekspor menyorot data warga belajar yang belum lengkap (mis. NIK belum 16 digit, Nama Ibu Kandung kosong).
- Menghasilkan file `.xlsx` dan `.csv` dengan header kolom yang sesuai urutan pengisian Dapodik PAUD-Dikdasmen/Kesetaraan.

---

## 6. Panduan UI/UX & Design System

Sebagai **UI/UX Designer**, prinsip utama desain ini adalah **"Kredibel seperti Institusi Resmi, Semudah Aplikasi Chat di HP"**.

### 6.1 Prinsip Desain Utama
1. **Mobile-First & Thumb-Friendly:** Mayoritas warga belajar pekerja mengakses dari smartphone. Semua elemen interaktif minimal berukuran `44x44px`, navigasi utama LMS mobile menggunakan *Bottom Bar* (maks 5 item), dan tabel kompleks otomatis berubah menjadi *Card List* di layar kecil (`< 768px`).
2. **Low-Bandwidth & Hemat Kuota:**
   - Tidak ada animasi berat, autoplay video, atau gambar hero berukuran megabyte.
   - Seluruh gambar menggunakan format WebP/AVIF melalui `next/image` dengan lazy loading.
   - Ukuran halaman awal target < 300 KB (gzipped) di luar media konten.
3. **Ramah Usia Heterogen (Remaja & Dewasa):**
   - Bahasa Indonesia yang jelas, sopan, lugas, dan bebas jargon teknis (*"Kumpul Tugas"* alih-alih *"Submit Assignment"*, *"Cek Status Pendaftaran"* alih-alih *"Track Application"*).
   - Ukuran teks dasar minimal `16px` (`1rem`), line-height nyaman (`1.6`), dan kontras warna mematuhi **WCAG 2.1 AA** (minimal 4.5:1 untuk teks normal).
4. **Trust-First di Website Publik:**
   - Lencana resmi (**NPSN**, **Terakreditasi BAN-PDM**, **Terdaftar Dapodik**) ditempatkan di area *above-the-fold* Beranda dan Footer.
5. **PWA-Ready:**
   - Menyediakan `manifest.json` dan Service Worker untuk instalasi *"Tambahkan ke Layar Utama"* di Android/iOS, serta caching shell aplikasi dan teks modul yang sudah dibuka agar tetap bisa dibaca saat sinyal lemah.

### 6.2 Sistem Visual (Design Tokens)
- **Palet Warna (Modern Institutional):**
  - **Primary (Trust Navy / Biru Pendidikan):** `#1E3A8A` (hover `#1E40AF`) — melambangkan kredibilitas, formalitas, dan kepercayaan publik.
  - **Secondary (Growth Teal / Hijau Pendidikan Nonformal):** `#0F766E` — melambangkan pemberdayaan, kemandirian, dan keterjangkauan.
  - **Accent (Warm Amber):** `#D97706` — digunakan hemat untuk CTA PPDB, pengingat tenggat, dan highlight status.
  - **Neutral Surface:** Background `#F8FAFC`, Card `#FFFFFF`, Border `#E2E8F0`, Teks Utama `#0F172A`, Teks Sekunder `#475569`.
  - **Semantic Status:** Sukses/Sah `#15803D`, Peringatan/Pending `#B45309`, Error/Ditolak `#B91C1C`.
- **Tipografi:**
  - **Heading:** `Plus Jakarta Sans` (modern, ramah, tegas untuk judul & navigasi).
  - **Body & UI:** `Inter` (sangat mudah dibaca di layar HP kecil, angka tabular rapi untuk nilai & jadwal).
  - **Monospace (Kode Pendaftaran/Token/No. Surat):** `JetBrains Mono` atau system mono.

### 6.3 Pola Tata Letak Layar Kunci (Wireframe Konseptual)
- **Dashboard Warga Belajar (Mobile):**
  1. Top bar: Logo PKBM, badge Program/Rombel (`Paket C • Fase F`), ikon Notifikasi.
  2. Banner aksi prioritas (mis. *"Ujian Bahasa Indonesia dibuka sampai 21.00 — Mulai Sekarang"*).
  3. Kartu Progres Semester (Progres Modul % + Capaian SKK).
  4. Bagian *"Jadwal Terdekat"* (kartu sesi dengan badge Tatap Muka / Daring + tombol Gabung/Presensi).
  5. Bagian *"Tugas Belum Dikumpulkan"* (maks 3 teratas + link Lihat Semua).
  6. Bottom Navigation Bar: `Beranda | Kelas | Jadwal | Ujian | Profil`.
- **Ruang Ujian CBT:**
  - Header lengket (sticky) super ringkas: `Nomor Soal (3/40)` | `Timer 00:42:15` | Tombol `Daftar Soal` (membuka drawer grid nomor soal).
  - Area soal bersih dengan ukuran font dapat diperbesar (`A- / A+`) untuk kenyamanan warga belajar dewasa.
  - Footer sticky: `Sebelumnya` | `Ragu-ragu` | `Selanjutnya / Kumpulkan`.

---

## 7. Arsitektur Teknis & Desain Sistem

### 7.1 Tech Stack & Justifikasi

| Lapisan | Teknologi Pilihan | Alasan Pemilihan (Efisiensi & Skalabilitas) |
| :--- | :--- | :--- |
| **Framework Fullstack** | **Next.js (App Router, TypeScript)** | Satu codebase untuk Website Publik (SSR/ISR untuk SEO tinggi) dan Portal LMS/Admin interaktif. |
| **UI & Styling** | **Tailwind CSS + shadcn/ui + Lucide Icons** | Komponen aksesibel, konsisten, ukuran bundle kecil, sangat cepat dikembangkan tanpa bloat. |
| **Database** | **PostgreSQL** | Relasional kuat untuk data akademik, nilai, transaksi SPP, dan integritas referensial. |
| **ORM & Migrasi** | **Prisma ORM** (atau Drizzle ORM) | Type-safety penuh dari database ke frontend, migrasi terkontrol. |
| **Autentikasi & RBAC** | **Auth.js (NextAuth v5) / Lucia-style Session** (Credentials + HTTP-only Cookie) | Kontrol penuh RBAC 5 peran via Middleware & Server Actions/Route Handlers. |
| **Validasi Data** | **Zod** | Validasi input seragam di form frontend dan API/Server Actions backend. |
| **Penyimpanan File** | **Cloudflare R2 / S3-Compatible Storage** | Berkas PII (KTP, KK, Akta, Ijazah) & bukti transfer disimpan di bucket **privat** diakses via **Signed URL** berbatas waktu. |
| **PDF & Excel** | **`@react-pdf/renderer` (atau Puppeteer headless untuk E-Rapor)** + **`exceljs`** + **`qrcode`** | Generator E-Rapor/Surat PDF presisi cetak A4 + QR Code, dan ekspor `.xlsx` format bantu Dapodik. |
| **PWA** | **Serwist / Next PWA Manifest** | Instalasi ke Home Screen & caching aset dasar untuk koneksi lambat. |
| **Deployment** | **VPS (Docker + Coolify / Reverse Proxy Caddy/Nginx)** atau **Vercel + Managed Postgres** | Fleksibel sesuai anggaran PKBM (VPS Indonesia hemat biaya & latensi rendah). |

### 7.2 Skema Database Inti (Entity Relationship Overview)

```mermaid
erDiagram
    USERS ||--o| STUDENTS : has_profile
    USERS ||--o| TUTORS : has_profile
    ACADEMIC_YEARS ||--o{ CLASSROOMS : contains
    PROGRAMS ||--o{ SUBJECTS : defines
    PROGRAMS ||--o{ CLASSROOMS : groups
    CLASSROOMS ||--o{ ENROLLMENTS : has
    STUDENTS ||--o{ ENROLLMENTS : joins
    CLASSROOMS ||--o{ TEACHING_ASSIGNMENTS : assigned_to
    TUTORS ||--o{ TEACHING_ASSIGNMENTS : teaches
    SUBJECTS ||--o{ TEACHING_ASSIGNMENTS : for_subject

    TEACHING_ASSIGNMENTS ||--o{ MODULES : contains
    TEACHING_ASSIGNMENTS ||--o{ SESSIONS : schedules
    TEACHING_ASSIGNMENTS ||--o{ ASSIGNMENTS : gives
    TEACHING_ASSIGNMENTS ||--o{ EXAMS : conducts

    MODULES ||--o{ MODULE_PROGRESS : tracks
    SESSIONS ||--o{ ATTENDANCES : records
    ASSIGNMENTS ||--o{ SUBMISSIONS : receives
    EXAMS ||--o{ EXAM_QUESTIONS : includes
    EXAMS ||--o{ EXAM_ATTEMPTS : taken_by

    STUDENTS ||--o{ INVOICES : billed
    INVOICES ||--o{ PAYMENT_PROOFS : paid_via
    STUDENTS ||--o{ DIGITAL_DOCUMENTS : issued
    PPDB_APPLICATIONS ||--o{ PPDB_DOCUMENTS : attaches
```

**Ringkasan Tabel Utama:**
- **Identitas & RBAC:** `users` (id, email/username, password_hash, role, status), `students` (user_id, nisn, nik, nama_ibu_kandung, tempat_lahir, tgl_lahir, funding_type [`BOP_GRATIS`|`MANDIRI_BERBAYAR`], status), `tutors` (user_id, nuptk/nip, pendidikan_terakhir, spesialisasi).
- **Struktur Akademik (Ekstensibel):** `academic_years`, `programs` (code: `PAKET_B`, `PAKET_C`, jp_duration_minutes: 40/45, future: `PAKET_A`, `VOKASI`), `subjects` (program_id, phase: `D`|`E`|`F`, category: `UMUM`|`PEMBERDAYAAN_P5`, target_skk), `classrooms` (rombel, wali_rombel_id), `enrollments`, `teaching_assignments`.
- **PPDB:** `ppdb_waves`, `ppdb_applications` (reg_code, program_id, entry_type [`BARU`|`PINDAHAN`], funding_request, status, review_notes), `ppdb_documents` (doc_type: `IJAZAH`|`KK`|`AKTA`|`KTP`|`FOTO`|`RAPOR_MUTASI`, file_key, is_valid).
- **LMS & SKK:** `modules` (title, content_md, attachment_key, video_url, estimated_jp, is_published), `module_progress`, `forum_posts`, `sessions` (mode: `TATAP_MUKA`|`TUTORIAL`|`MANDIRI`, duration_jp, meeting_url, attendance_code, scheduled_at), `attendances`, `assignments` (type: `TUGAS`|`PROJEK_P5`, due_at), `submissions`.
- **CBT:** `question_bank`, `exams` (duration_min, start_at, end_at, shuffle_questions, max_tab_switches), `exam_questions`, `exam_attempts` (started_at, submitted_at, tab_switch_count, auto_score, manual_score, final_score), `exam_answers`.
- **Keuangan:** `invoices` (student_id, period, amount, status: `UNPAID`|`WAITING_VERIFICATION`|`PAID`|`WAIVED_BOP`), `payment_proofs` (file_key, verified_by, verified_at, rejection_reason).
- **Dokumen, E-Rapor & CMS:** `report_cards` (enrollment_id, grades_json, skk_summary_json, p5_notes, wali_notes, status: `DRAFT`|`SUBMITTED`|`APPROVED`), `digital_documents` (doc_type: `RAPOR`|`SURAT_AKTIF`|`SKL`|`SERTIFIKAT`, doc_number, verify_code, pdf_key, approved_by, approved_at, status: `VALID`|`REVOKED`), `cms_posts`, `cms_settings`, `audit_logs`.

### 7.3 Keamanan, Privasi PII & Kebutuhan Non-Fungsional
1. **Proteksi Data Pribadi (UU PDP Indonesia):** Berkas PPDB (KTP, KK, Akta Kelahiran, Ijazah) adalah data sensitif. File **dilarang** diletakkan di folder `public/`. Wajib disimpan di Object Storage privat dan diakses hanya melalui *Pre-signed URL* berumur pendek (mis. 5 menit) setelah pengecekan role server-side.
2. **Keamanan Aplikasi:** Password di-hash dengan `argon2` atau `bcrypt`, proteksi CSRF & Rate Limiting pada endpoint Login, PPDB submit, dan Cek Verifikasi QR, sanitasi HTML/Markdown untuk mencegah XSS di forum & modul.
3. **Backup & Retensi:** Backup otomatis PostgreSQL harian (pg_dump terenkripsi ke storage terpisah) dan audit log untuk perubahan nilai, verifikasi pembayaran, dan penerbitan/pencabutan dokumen digital.
4. **Kinerja & Ketersediaan:** Target uptime 99,5% (khususnya kritis saat pekan ujian CBT/UPK); indeks database optimal pada kolom `enrollment_id`, `exam_id`, `verify_code`, dan `reg_code`.

---

## 8. Rencana Implementasi & Roadmap Pengembangan

### 8.1 Rencana Pengembangan Fase 1 (MVP Lengkap — Estimasi 12 Minggu / 6 Sprint)

| Sprint | Minggu | Fokus Deliverable | Kriteria Selesai (Definition of Done) |
| :--- | :---: | :--- | :--- |
| **Sprint 1** | M1–M2 | **Fondasi Sistem, Auth RBAC & CMS Website Publik** | Setup Next.js + Postgres + Prisma + R2; Auth 5 peran & middleware proteksi rute; halaman publik (Beranda, Profil & Legalitas NPSN/Akreditasi, Program Paket B/C, Berita, FAQ, Kontak) + Admin CMS dasar. |
| **Sprint 2** | M3–M4 | **PPDB Online, Lacak Status & Data Induk Akademik** | Form PPDB 4 langkah + kompresi & upload berkas ke R2 privat; halaman `/ppdb/lacak` + revisi berkas; Admin verifikasi PPDB -> konversi otomatis ke Warga Belajar; CRUD Tahun Ajaran, Program, Mapel, Rombel, Tutor, dan Warga Belajar. |
| **Sprint 3** | M5–M6 | **LMS Inti: Kelas, Modul, Tugas/P5 & Forum** | Portal Warga Belajar & Tutor untuk kelas ampuan; manajemen modul (teks/PDF/embed video), progres belajar mandiri, penugasan & projek P5, Quick Grader tutor, serta forum diskusi per modul. |
| **Sprint 4** | M7–M8 | **Blended Schedule, Presensi SKK & Modul CBT Ringan** | Jadwal sesi Tatap Muka/Tutorial/Daring (link Zoom/GMeet), kode presensi & kalkulasi otomatis capaian SKK; Bank Soal & Ujian CBT (PG, PG Kompleks/AKM, Isian, Esai, timer server, auto-save, acak soal, deteksi pindah tab, koreksi esai). |
| **Sprint 5** | M9–M10 | **Keuangan (SPP/BOP), E-Rapor PDF, Surat QR & Ekspor Dapodik** | Manajemen jalur BOP & tagihan SPP Mandiri + upload/verifikasi bukti transfer; Rekap nilai akhir & Wali Rombel; Generator E-Rapor PDF & Surat Keterangan/SKL + approval Kepala PKBM (QR Code); halaman publik `/verifikasi`; Ekspor Excel/CSV bantu Dapodik. |
| **Sprint 6** | M11–M12 | **Dashboard Kepala PKBM, Optimasi PWA, UAT & Go-Live** | Dashboard eksekutif & laporan kesiapan akreditasi; konfigurasi PWA & audit Lighthouse Mobile/Low-Bandwidth; uji penetrasi keamanan dasar (RBAC & PII); UAT bersama tim PKBM (Admin, Tutor, perwakilan Warga Belajar) & migrasi data awal. |

### 8.2 Roadmap Fase 2 (Pengembangan Lanjutan Pasca Go-Live)
1. **Integrasi Payment Gateway Otomatis:** Pembayaran SPP & pendaftaran via QRIS / Virtual Account (Midtrans atau Xendit) dengan rekonsiliasi status otomatis.
2. **Notifikasi WhatsApp API Otomatis:** Pengingat jadwal ujian/kelas, status verifikasi PPDB, pengingat jatuh tempo SPP, dan pemberitahuan terbitnya E-Rapor.
3. **Portal Khusus Orang Tua / Wali:** Akun read-only terhubung ke warga belajar usia sekolah untuk memantau presensi, progres tugas, nilai, dan tagihan.
4. **Ekspansi Program Pendidikan:** Aktivasi **Paket A (Setara SD — Fase A/B/C)** serta modul pendaftaran & sertifikasi **Program Kursus/Vokasi Keterampilan** untuk masyarakat umum.
5. **Mode Offline Lanjutan (PWA Sync):** Unduh paket modul teks untuk belajar tanpa sinyal penuh dan sinkronisasi progres otomatis saat kembali online.

### 8.3 Risiko Utama & Mitigasi

| Risiko | Dampak | Strategi Mitigasi |
| :--- | :--- | :--- |
| **Koneksi warga belajar putus saat ujian CBT** | Jawaban hilang & peserta panik | Simpan jawaban lokal (`localStorage`) + sinkronisasi otomatis berkala; admin/tutor punya tombol perpanjangan waktu darurat per peserta. |
| **Warga belajar dewasa kesulitan navigasi LMS** | Tingkat adopsi rendah | Uji coba (usability testing) langsung pada 3–5 calon pengguna dewasa di Sprint 3; sediakan panduan video singkat 2 menit di dashboard. |
| **Data PPDB tidak sesuai format Dapodik** | Operator tetap kerja dua kali | Terapkan validasi format NIK (16 digit), NISN (10 digit), dan nama ibu kandung sejak formulir PPDB serta checklist validasi sebelum ekspor Excel. |
| **Biaya bandwidth & storage membengkak** | Operasional PKBM terbebani | Video wajib menggunakan embed YouTube (Unlisted) / Google Drive; gambar berkas dikompresi di sisi browser sebelum diunggah ke Cloudflare R2 (bebas biaya egress). |

---

## 9. Langkah Selanjutnya Sebelum Coding
1. Review dan finalisasi isi `PRD.md` bersama pengelola PKBM (konfirmasi nama lembaga, NPSN, daftar mapel lokal/P5 yang diajarkan, dan format kop surat/rapor yang dipakai saat ini).
2. Penyusunan **Wireframe / UI Kit** untuk 5 layar utama (Beranda Publik, Form PPDB, Dashboard Warga Belajar, Ruang Ujian CBT, dan Verifikasi PPDB Admin).
3. Inisialisasi repositori Next.js + TypeScript + Tailwind + Prisma schema di workspace proyek dan eksekusi mulai **Sprint 1**.
