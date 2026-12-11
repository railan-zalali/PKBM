"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  MessageCircle,
  UserPlus,
  Eye,
  FileText,
  Search,
  CalendarDays,
  Power,
  Plus,
  ExternalLink,
} from "lucide-react";

export interface AdminPpdbDoc {
  id: string;
  docType: string;
  label: string;
  fileKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  reviewNote: string | null;
  previewUrl: string;
}

export interface AdminPpdbItem {
  id: string;
  regCode: string;
  fullName: string;
  nik: string;
  nisn: string | null;
  birthPlace: string;
  birthDate: string;
  motherName: string;
  phone: string;
  email: string | null;
  address: string;
  guardianName: string | null;
  guardianPhone: string | null;
  occupation: string | null;
  programCode: string;
  entryType: string;
  fundingRequest: string;
  previousSchool: string;
  documentsSummary: string;
  status: string;
  reviewNotes: string | null;
  convertedStudentId: string | null;
  createdAt: string;
  documents: AdminPpdbDoc[];
}

export interface AdminWaveItem {
  id: string;
  name: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  quota: number;
  isOpen: boolean;
  announcement: string | null;
  applicationCount: number;
}

export interface ClassroomOption {
  id: string;
  name: string;
  programCode: string;
  programName: string;
}

const STATUS_TABS = [
  { key: "ALL", label: "Semua" },
  { key: "BARU", label: "Baru" },
  { key: "PERLU_PERBAIKAN", label: "Perlu Perbaikan" },
  { key: "TERVERIFIKASI", label: "Terverifikasi" },
  { key: "DITERIMA", label: "Diterima" },
  { key: "DITOLAK", label: "Ditolak" },
];

function formatPhoneToWa(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

export function AdminPpdbManager({
  applications,
  waves,
  classrooms,
}: {
  applications: AdminPpdbItem[];
  waves: AdminWaveItem[];
  classrooms: ClassroomOption[];
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(applications[0]?.id ?? "");
  const [previewDoc, setPreviewDoc] = useState<AdminPpdbDoc | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  // Review state per selected applicant
  const [reviewStatus, setReviewStatus] = useState<string>(
    applications[0]?.status ?? "BARU",
  );
  const [reviewNotes, setReviewNotes] = useState<string>(
    applications[0]?.reviewNotes ?? "",
  );
  const [docNoteMap, setDocNoteMap] = useState<Record<string, string>>({});

  // Convert form state
  const [convertClassroomId, setConvertClassroomId] = useState<string>(
    classrooms[0]?.id ?? "",
  );
  const [convertFunding, setConvertFunding] = useState<string>(
    applications[0]?.fundingRequest ?? "MANDIRI_BERBAYAR",
  );
  const [convertEmail, setConvertEmail] = useState<string>(
    applications[0]?.email ?? "",
  );
  const [convertPassword, setConvertPassword] = useState("pkbm123");
  const [createdCreds, setCreatedCreds] = useState<{
    fullName: string;
    phone: string;
    email: string;
    initialPassword: string;
    nisn: string;
    classroomName: string;
  } | null>(null);

  // Wave creation toggle
  const [showNewWave, setShowNewWave] = useState(false);
  const [waveForm, setWaveForm] = useState({
    name: "Gelombang 2 — Tahun Ajaran 2026/2027",
    academicYear: "2026/2027",
    startDate: "2027-03-01",
    endDate: "2027-06-30",
    quota: 100,
    announcement: "",
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.regCode.toLowerCase().includes(q) ||
        a.nik.includes(q)
      );
    });
  }, [applications, statusFilter, query]);

  const selected =
    filtered.find((a) => a.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!selected) return;
    setReviewStatus(selected.status);
    setReviewNotes(selected.reviewNotes ?? "");
    setConvertFunding(selected.fundingRequest);
    setConvertEmail(selected.email ?? "");
    const matchingRoom =
      classrooms.find((c) => c.programCode === selected.programCode) ??
      classrooms[0];
    setConvertClassroomId(matchingRoom?.id ?? "");
    setPreviewDoc(selected.documents[0] ?? null);
  }, [selected?.id, classrooms]);

  function selectApplicant(app: AdminPpdbItem) {
    setSelectedId(app.id);
    setReviewStatus(app.status);
    setReviewNotes(app.reviewNotes ?? "");
    setConvertFunding(app.fundingRequest);
    setConvertEmail(app.email ?? "");
    const matchingRoom =
      classrooms.find((c) => c.programCode === app.programCode) ?? classrooms[0];
    setConvertClassroomId(matchingRoom?.id ?? "");
    setPreviewDoc(app.documents[0] ?? null);
    setCreatedCreds(null);
    setNotice(null);
  }

  async function saveApplicationReview() {
    if (!selected) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/ppdb/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: reviewStatus, reviewNotes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal memperbarui status." });
        return;
      }
      setNotice({
        type: "ok",
        text: `Status ${selected.regCode} diperbarui ke ${reviewStatus} dan langsung tampil di /ppdb/lacak.`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function reviewDocument(
    doc: AdminPpdbDoc,
    status: "VALID" | "NEEDS_REVISION",
  ) {
    if (!selected) return;
    setBusy(true);
    setNotice(null);
    try {
      const note =
        docNoteMap[doc.id] ||
        (status === "NEEDS_REVISION"
          ? `Mohon unggah ulang ${doc.label} yang lebih jelas & tidak terpotong.`
          : "Berkas terbaca jelas dan sesuai.");
      const res = await fetch(`/api/admin/ppdb/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentReview: {
            documentId: doc.id,
            status,
            reviewNote: note,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal memverifikasi berkas." });
        return;
      }
      if (status === "NEEDS_REVISION") {
        setReviewStatus("PERLU_PERBAIKAN");
        setReviewNotes(note);
      }
      setNotice({
        type: "ok",
        text:
          status === "VALID"
            ? `${doc.label} ditandai Valid.`
            : `${doc.label} ditandai Perlu Perbaikan. Pendaftar kini bisa unggah ulang di /ppdb/lacak.`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function convertToStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/ppdb/${selected.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroomId: convertClassroomId,
          fundingType: convertFunding,
          email: convertEmail,
          initialPassword: convertPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Gagal mengonversi pendaftar." });
        return;
      }
      setCreatedCreds({
        fullName: selected.fullName,
        phone: selected.phone,
        ...data.credentials,
      });
      setReviewStatus("DITERIMA");
      setNotice({
        type: "ok",
        text: `${selected.fullName} resmi aktif sebagai Warga Belajar di ${data.credentials.classroomName}!`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleWave(wave: AdminWaveItem) {
    const res = await fetch(`/api/admin/ppdb/waves/${wave.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isOpen: !wave.isOpen }),
    });
    if (res.ok) {
      setNotice({
        type: "ok",
        text: `${wave.name} kini ${wave.isOpen ? "DITUTUP" : "DIBUKA"}.`,
      });
      router.refresh();
    }
  }

  async function createWave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/ppdb/waves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...waveForm, isOpen: true }),
    });
    if (res.ok) {
      setShowNewWave(false);
      setNotice({ type: "ok", text: "Gelombang PPDB baru berhasil dibuat." });
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Gelombang PPDB Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-teal-700" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Pengaturan Gelombang PPDB
              </h2>
              <p className="text-xs text-slate-500">
                Kontrol status buka/tutup formulir PPDB online dan kuota pendaftar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNewWave((v) => !v)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-navy-900 px-3 text-xs font-semibold text-navy-900 hover:bg-navy-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Gelombang Baru
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {waves.map((w) => (
            <div
              key={w.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-slate-900">{w.name}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      w.isOpen
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {w.isOpen ? "DIBUKA" : "DITUTUP"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  {w.startDate} s.d. {w.endDate} • Terisi {w.applicationCount}/
                  {w.quota}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleWave(w)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                  w.isOpen
                    ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    : "bg-teal-700 text-white hover:bg-teal-800"
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {w.isOpen ? "Tutup" : "Buka"}
              </button>
            </div>
          ))}
        </div>

        {showNewWave && (
          <form
            onSubmit={createWave}
            className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4"
          >
            <input
              required
              value={waveForm.name}
              onChange={(e) => setWaveForm({ ...waveForm, name: e.target.value })}
              placeholder="Nama Gelombang"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              required
              type="date"
              value={waveForm.startDate}
              onChange={(e) =>
                setWaveForm({ ...waveForm, startDate: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              required
              type="date"
              value={waveForm.endDate}
              onChange={(e) =>
                setWaveForm({ ...waveForm, endDate: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              value={waveForm.quota}
              onChange={(e) =>
                setWaveForm({ ...waveForm, quota: Number(e.target.value) || 50 })
              }
              placeholder="Kuota"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              value={waveForm.announcement}
              onChange={(e) =>
                setWaveForm({ ...waveForm, announcement: e.target.value })
              }
              placeholder="Pesan pengumuman gelombang (opsional)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              Simpan Gelombang
            </button>
          </form>
        )}
      </section>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const count =
              tab.key === "ALL"
                ? applications.length
                : applications.filter((a) => a.status === tab.key).length;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === tab.key
                    ? "bg-navy-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama / kode / NIK..."
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs"
          />
        </div>
      </div>

      {/* Master-Detail Side-by-Side Workbench */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Applicant List */}
        <div className="space-y-2.5 lg:col-span-5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              Tidak ada pendaftar pada filter ini.
            </div>
          ) : (
            filtered.map((app) => {
              const isSelected = selected?.id === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => selectApplicant(app)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-navy-900 bg-navy-50/70 ring-2 ring-navy-900/15"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-navy-900">
                      {app.regCode}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        app.status === "DITERIMA"
                          ? "bg-emerald-100 text-emerald-800"
                          : app.status === "PERLU_PERBAIKAN"
                            ? "bg-amber-100 text-amber-800"
                            : app.status === "DITOLAK"
                              ? "bg-red-100 text-red-700"
                              : app.status === "TERVERIFIKASI"
                                ? "bg-teal-100 text-teal-800"
                                : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {app.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-sm font-bold text-slate-900">
                    {app.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {app.programCode === "PAKET_B"
                      ? "Paket B (SMP)"
                      : app.programCode === "PAKET_C"
                        ? "Paket C (SMA)"
                        : app.programCode.replace(/_/g, " ")}{" "}
                    • {app.entryType} •{" "}
                    {app.fundingRequest === "BOP_GRATIS" ? "Ajukan BOP" : "Mandiri"}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {app.documents.length} berkas terunggah • WA {app.phone}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Right: Side-by-Side Detail, Document Preview & Conversion */}
        <div className="space-y-5 lg:col-span-7">
          {!selected ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Pilih pendaftar di sebelah kiri untuk memverifikasi berkas.
            </div>
          ) : (
            <>
              {/* Biodata & WA Action */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <p className="font-mono text-xs font-bold text-navy-900">
                      {selected.regCode}
                    </p>
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      {selected.fullName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selected.previousSchool} ({selected.entryType})
                    </p>
                  </div>
                  <a
                    href={`https://wa.me/${formatPhoneToWa(selected.phone)}?text=${encodeURIComponent(
                      `Halo ${selected.fullName}, kami dari Operator PKBM Tunas Mandiri terkait pendaftaran ${selected.regCode} (Status: ${selected.status}). ${selected.reviewNotes ?? ""}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Kirim Info via WA
                  </a>
                </div>

                <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">NIK (16 Digit)</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {selected.nik}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">NISN</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {selected.nisn ?? "Belum diisi"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Tempat, Tanggal Lahir</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.birthPlace}, {selected.birthDate}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Nama Ibu Kandung</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.motherName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Kontak & Email</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.phone} {selected.email ? `• ${selected.email}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Wali & Pekerjaan</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.guardianName ?? "-"}{" "}
                      {selected.occupation ? `(${selected.occupation})` : ""}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Alamat Domisili</dt>
                    <dd className="font-medium text-slate-800">
                      {selected.address}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Document Side-by-Side Verification */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="flex items-center gap-1.5 font-display text-base font-bold text-slate-900">
                  <FileText className="h-4 w-4 text-navy-900" />
                  Verifikasi Berkas Privat ({selected.documents.length} Berkas)
                </h3>

                {selected.documents.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Pendaftar belum mengunggah berkas digital. Ringkasan:{" "}
                    {selected.documentsSummary}
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {selected.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className={`rounded-xl border p-3.5 ${
                          previewDoc?.id === doc.id
                            ? "border-navy-900 bg-navy-50/40"
                            : "border-slate-200 bg-slate-50/50"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-bold text-slate-900">
                                {doc.label}
                              </p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  doc.status === "VALID"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : doc.status === "NEEDS_REVISION"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-slate-200 text-slate-700"
                                }`}
                              >
                                {doc.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {doc.fileName} • {Math.round(doc.sizeBytes / 1024)} KB
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" /> Pratinjau
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => reviewDocument(doc, "VALID")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Valid
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => reviewDocument(doc, "NEEDS_REVISION")}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" /> Revisi
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={docNoteMap[doc.id] ?? doc.reviewNote ?? ""}
                          onChange={(e) =>
                            setDocNoteMap({ ...docNoteMap, [doc.id]: e.target.value })
                          }
                          placeholder="Catatan khusus berkas (opsional, mis. foto KK buram)..."
                          className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    ))}

                    {previewDoc &&
                      selected.documents.some((d) => d.id === previewDoc.id) && (
                        <div className="rounded-xl border border-slate-300 bg-slate-900/5 p-3">
                          <div className="mb-2 flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">
                              Pratinjau: {previewDoc.label} ({previewDoc.fileName})
                            </span>
                            <a
                              href={previewDoc.previewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-navy-900 hover:underline"
                            >
                              Buka Tab Baru <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          {previewDoc.mimeType.startsWith("image/") ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={previewDoc.previewUrl}
                              alt={previewDoc.label}
                              className="max-h-72 w-full rounded-lg border border-slate-200 bg-white object-contain"
                            />
                          ) : (
                            <iframe
                              src={previewDoc.previewUrl}
                              title={previewDoc.label}
                              className="h-72 w-full rounded-lg border border-slate-200 bg-white"
                            />
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>

              {/* Status & Review Notes Update */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Keputusan Verifikasi Pendaftaran
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Status PPDB
                    </label>
                    <select
                      value={reviewStatus}
                      onChange={(e) => setReviewStatus(e.target.value)}
                      className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs font-semibold"
                    >
                      <option value="BARU">BARU</option>
                      <option value="PERLU_PERBAIKAN">PERLU PERBAIKAN</option>
                      <option value="TERVERIFIKASI">TERVERIFIKASI</option>
                      <option value="DITERIMA">DITERIMA</option>
                      <option value="DITOLAK">DITOLAK</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Catatan untuk Pendaftar (Tampil di /ppdb/lacak)
                    </label>
                    <input
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Tulis hasil pemeriksaan berkas..."
                      className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={saveApplicationReview}
                  className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                >
                  Simpan Status Verifikasi
                </button>
              </div>

              {/* Automatic Conversion to Warga Belajar Aktif */}
              <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5">
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-teal-950">
                  <UserPlus className="h-5 w-5 text-teal-700" />
                  Konversi Otomatis ke Warga Belajar Aktif (Akun LMS + Rombel)
                </h3>

                {selected.convertedStudentId ? (
                  <p className="mt-2 text-xs font-semibold text-emerald-800">
                    ✓ Pendaftar ini sudah resmi dikonversi menjadi Warga Belajar
                    Aktif dan terdaftar di Direktori Akademik.
                  </p>
                ) : (
                  <form onSubmit={convertToStudent} className="mt-3 space-y-3">
                    <p className="text-xs text-teal-900">
                      Satu klik untuk membuat akun login LMS, profil Dapodik Warga
                      Belajar, memasukkan ke Rombel, dan menetapkan status biaya
                      BOP/Mandiri.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Penempatan Rombel *
                        </label>
                        <select
                          required
                          value={convertClassroomId}
                          onChange={(e) => setConvertClassroomId(e.target.value)}
                          className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
                        >
                          {classrooms.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.programName})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Penetapan Jalur Pembiayaan *
                        </label>
                        <select
                          value={convertFunding}
                          onChange={(e) => setConvertFunding(e.target.value)}
                          className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
                        >
                          <option value="BOP_GRATIS">
                            Subsidi BOP Gratis (Bebas SPP)
                          </option>
                          <option value="MANDIRI_BERBAYAR">
                            Mandiri / Berbayar (Buat Tagihan Awal)
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Email Login LMS (Opsional — otomatis jika kosong)
                        </label>
                        <input
                          type="email"
                          value={convertEmail}
                          onChange={(e) => setConvertEmail(e.target.value)}
                          placeholder={`${selected.regCode.toLowerCase()}@warga.pkbm.id`}
                          className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Kata Sandi Awal *
                        </label>
                        <input
                          required
                          minLength={6}
                          value={convertPassword}
                          onChange={(e) => setConvertPassword(e.target.value)}
                          className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busy || !convertClassroomId}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <UserPlus className="h-4 w-4" />
                      Terima & Aktifkan Akun Warga Belajar
                    </button>
                  </form>
                )}

                {createdCreds && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4 text-xs">
                    <p className="font-bold text-emerald-800">
                      Akun LMS Warga Belajar Berhasil Dibuat!
                    </p>
                    <p className="mt-1 font-mono text-slate-800">
                      Email: {createdCreds.email} • Sandi:{" "}
                      {createdCreds.initialPassword} • NISN: {createdCreds.nisn}
                    </p>
                    <a
                      href={`https://wa.me/${formatPhoneToWa(createdCreds.phone)}?text=${encodeURIComponent(
                        `Selamat ${createdCreds.fullName}! Anda resmi DITERIMA di ${createdCreds.classroomName} PKBM Tunas Mandiri.\n\nAkses Portal LMS:\nEmail: ${createdCreds.email}\nSandi awal: ${createdCreds.initialPassword}\n\nSilakan login melalui menu Masuk LMS di website kami.`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Kirim Akun LMS ke WhatsApp Warga Belajar
                    </a>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
