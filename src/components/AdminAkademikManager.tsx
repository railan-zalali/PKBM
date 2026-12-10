"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Calendar,
  BookOpen,
  Layers,
  Users,
  UserCheck,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Pencil,
  X,
} from "lucide-react";

export interface AkademikDataProps {
  years: Array<{
    id: string;
    name: string;
    semester: string;
    isActive: boolean;
    classroomCount: number;
  }>;
  programs: Array<{
    id: string;
    code: string;
    name: string;
    equivalentLevel: string;
    phases: string;
    jpMinutes: number;
    registrationFee: number;
    monthlyFee: number;
    isActive: boolean;
    subjects: Array<{
      id: string;
      code: string;
      name: string;
      phase: string;
      category: string;
      targetSkk: number;
      description: string;
    }>;
  }>;
  classrooms: Array<{
    id: string;
    name: string;
    phase: string;
    gradeLevel: number;
    programId: string;
    programName: string;
    academicYearLabel: string;
    waliTutorId: string | null;
    waliTutorName: string | null;
    enrollments: Array<{
      id: string;
      studentId: string;
      studentName: string;
      nisn: string;
      fundingType: string;
    }>;
    teachingAssignments: Array<{
      id: string;
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      tutorId: string;
      tutorName: string;
    }>;
  }>;
  tutors: Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    isActive: boolean;
    nuptk: string;
    education: string;
    specialization: string;
    bio: string;
  }>;
  students: Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    nisn: string;
    nik: string;
    birthPlace: string;
    birthDate: string;
    motherName: string;
    address: string;
    fundingType: string;
    status: string;
    classrooms: string[];
  }>;
}

export function AdminAkademikManager({ data }: { data: AkademikDataProps }) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "years" | "curriculum" | "classrooms" | "students" | "tutors"
  >("classrooms");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  // 1. Academic year form
  const [yearForm, setYearForm] = useState({
    name: "2026/2027",
    semester: "GENAP",
    isActive: false,
  });

  // 2. Program & Subject forms
  const [showAddProgram, setShowAddProgram] = useState(false);
  const [progForm, setProgForm] = useState({
    code: "PAKET_A",
    name: "Program Paket A",
    equivalentLevel: "Setara SD / MI",
    phases: "Fase A, B, C (Kelas 1–6)",
    jpMinutes: 35,
    description: "Program pendidikan kesetaraan jenjang sekolah dasar berbasis Kurikulum Merdeka.",
    scheduleSummary: "Blended: Tatap Muka 2x seminggu + Modul Mandiri.",
    registrationFee: 100000,
    monthlyFee: 100000,
  });
  const [subjForm, setSubjForm] = useState({
    programId: data.programs[0]?.id ?? "",
    code: "",
    name: "",
    phase: "F",
    category: "UMUM",
    targetSkk: 3,
    description: "",
  });

  // 3. Classroom form & inline assignment selectors
  const activeYearId =
    data.years.find((y) => y.isActive)?.id ?? data.years[0]?.id ?? "";
  const [roomForm, setRoomForm] = useState({
    academicYearId: activeYearId,
    programId: data.programs[0]?.id ?? "",
    name: "",
    phase: "F",
    gradeLevel: 11,
    waliTutorId: data.tutors[0]?.id ?? "",
  });
  const [enrollSelect, setEnrollSelect] = useState<Record<string, string>>({});
  const [teachSubjectSelect, setTeachSubjectSelect] = useState<
    Record<string, string>
  >({});
  const [teachTutorSelect, setTeachTutorSelect] = useState<Record<string, string>>(
    {},
  );

  // 4. Student CRUD state
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [studentForm, setStudentForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "pkbm123",
    nisn: "",
    nik: "",
    birthPlace: "",
    birthDate: "",
    motherName: "",
    address: "",
    fundingType: "BOP_GRATIS",
    status: "AKTIF",
    classroomId: data.classrooms[0]?.id ?? "",
  });

  // 5. Tutor CRUD state
  const [editingTutorId, setEditingTutorId] = useState<string | null>(null);
  const [tutorForm, setTutorForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "pkbm123",
    nuptk: "",
    education: "",
    specialization: "",
    bio: "",
    isActive: true,
  });

  async function apiCall(
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body?: unknown,
    successText?: string,
  ): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(url, {
        method,
        ...(body
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: json.error ?? "Operasi gagal." });
        return false;
      }
      if (successText) setNotice({ type: "ok", text: successText });
      router.refresh();
      return true;
    } catch {
      setNotice({ type: "err", text: "Gagal terhubung ke server." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {[
          { id: "classrooms" as const, label: `Rombel & Tutor (${data.classrooms.length})`, icon: Layers },
          { id: "students" as const, label: `Warga Belajar (${data.students.length})`, icon: Users },
          { id: "tutors" as const, label: `Direktori Tutor (${data.tutors.length})`, icon: UserCheck },
          { id: "curriculum" as const, label: `Program & Mapel`, icon: BookOpen },
          { id: "years" as const, label: `Tahun Ajaran (${data.years.length})`, icon: Calendar },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setNotice(null);
            }}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition sm:text-sm ${
              tab === t.id
                ? "bg-navy-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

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

      {/* TAB: TAHUN AJARAN */}
      {tab === "years" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiCall(
                "/api/admin/akademik/years",
                "POST",
                yearForm,
                "Tahun ajaran baru berhasil ditambahkan.",
              );
            }}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              Tambah Tahun Ajaran / Semester
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tahun Ajaran *
              </label>
              <input
                required
                value={yearForm.name}
                onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
                placeholder="2026/2027"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Semester *
              </label>
              <select
                value={yearForm.semester}
                onChange={(e) =>
                  setYearForm({ ...yearForm, semester: e.target.value })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="GANJIL">GANJIL</option>
                <option value="GENAP">GENAP</option>
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={yearForm.isActive}
                onChange={(e) =>
                  setYearForm({ ...yearForm, isActive: e.target.checked })
                }
                className="h-4 w-4 rounded"
              />
              Langsung aktifkan sebagai semester berjalan
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="h-4 w-4" /> Simpan Tahun Ajaran
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {data.years.map((y) => (
              <div
                key={y.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-display text-base font-bold text-slate-900">
                      {y.name} — Semester {y.semester}
                    </p>
                    {y.isActive && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        AKTIF
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {y.classroomCount} Rombongan Belajar terdaftar
                  </p>
                </div>
                {!y.isActive && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      apiCall(
                        "/api/admin/akademik/years",
                        "PATCH",
                        { id: y.id, isActive: true },
                        `Tahun Ajaran ${y.name} (${y.semester}) diaktifkan.`,
                      )
                    }
                    className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Jadikan Aktif
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: PROGRAM & MATA PELAJARAN */}
      {tab === "curriculum" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Form Tambah Mapel */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await apiCall(
                  "/api/admin/akademik/curriculum",
                  "POST",
                  { entity: "subject", ...subjForm },
                  "Mata pelajaran baru berhasil ditambahkan.",
                );
                if (ok) {
                  setSubjForm({
                    ...subjForm,
                    code: "",
                    name: "",
                    description: "",
                  });
                }
              }}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Tambah Mata Pelajaran / P5
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddProgram((v) => !v)}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  {showAddProgram ? "Tutup Form Program" : "+ Tambah Program"}
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Program *
                  </label>
                  <select
                    value={subjForm.programId}
                    onChange={(e) =>
                      setSubjForm({ ...subjForm, programId: e.target.value })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                  >
                    {data.programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kode Mapel *
                  </label>
                  <input
                    required
                    value={subjForm.code}
                    onChange={(e) =>
                      setSubjForm({
                        ...subjForm,
                        code: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="PC-PPKN"
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-xs uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Mata Pelajaran *
                  </label>
                  <input
                    required
                    value={subjForm.name}
                    onChange={(e) =>
                      setSubjForm({ ...subjForm, name: e.target.value })
                    }
                    placeholder="Pendidikan Pancasila / P5 Kewirausahaan"
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kelompok *
                  </label>
                  <select
                    value={subjForm.category}
                    onChange={(e) =>
                      setSubjForm({ ...subjForm, category: e.target.value })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
                  >
                    <option value="UMUM">Mapel Umum</option>
                    <option value="PEMBERDAYAAN_P5">Pemberdayaan & P5</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Fase
                    </label>
                    <input
                      required
                      value={subjForm.phase}
                      onChange={(e) =>
                        setSubjForm({ ...subjForm, phase: e.target.value })
                      }
                      placeholder="D/E/F"
                      className="min-h-10 w-full rounded-xl border border-slate-300 px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Target SKK
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={subjForm.targetSkk}
                      onChange={(e) =>
                        setSubjForm({
                          ...subjForm,
                          targetSkk: Number(e.target.value) || 2,
                        })
                      }
                      className="min-h-10 w-full rounded-xl border border-slate-300 px-2.5 text-xs"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Deskripsi Singkat *
                </label>
                <textarea
                  required
                  rows={2}
                  value={subjForm.description}
                  onChange={(e) =>
                    setSubjForm({ ...subjForm, description: e.target.value })
                  }
                  placeholder="Ringkasan capaian kompetensi mapel..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="h-4 w-4" /> Tambah Mata Pelajaran
              </button>
            </form>

            {/* Daftar Program & Mapel */}
            <div className="space-y-4 lg:col-span-7">
              {showAddProgram && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await apiCall(
                      "/api/admin/akademik/curriculum",
                      "POST",
                      { entity: "program", ...progForm },
                      "Program baru berhasil ditambahkan.",
                    );
                    if (ok) setShowAddProgram(false);
                  }}
                  className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/60 p-5"
                >
                  <h3 className="font-display text-sm font-bold text-teal-950">
                    Tambah Program Baru (Ekspansi Paket A / Kursus Vokasi)
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      required
                      value={progForm.code}
                      onChange={(e) =>
                        setProgForm({
                          ...progForm,
                          code: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="Kode (PAKET_A)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                    />
                    <input
                      required
                      value={progForm.name}
                      onChange={(e) =>
                        setProgForm({ ...progForm, name: e.target.value })
                      }
                      placeholder="Nama Program"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      required
                      value={progForm.equivalentLevel}
                      onChange={(e) =>
                        setProgForm({
                          ...progForm,
                          equivalentLevel: e.target.value,
                        })
                      }
                      placeholder="Kesetaraan (Setara SD)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Simpan Program Baru
                  </button>
                </form>
              )}

              {data.programs.map((prog) => (
                <div
                  key={prog.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-teal-700">
                        {prog.code} • 1 JP = {prog.jpMinutes} menit
                      </span>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {prog.name} ({prog.equivalentLevel})
                      </h3>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {prog.subjects.length} Mapel
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {prog.subjects.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-navy-900">
                            {sub.code}
                          </span>{" "}
                          <span className="font-semibold text-slate-900">
                            {sub.name}
                          </span>
                          <span className="ml-2 text-slate-500">
                            Fase {sub.phase} • {sub.targetSkk} SKK •{" "}
                            {sub.category === "PEMBERDAYAAN_P5" ? "P5" : "Umum"}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Hapus mapel ${sub.name}?`)) {
                              apiCall(
                                `/api/admin/akademik/curriculum?subjectId=${sub.id}`,
                                "DELETE",
                                undefined,
                                `Mapel ${sub.name} dihapus.`,
                              );
                            }
                          }}
                          className="text-red-600 hover:text-red-800"
                          aria-label={`Hapus ${sub.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ROMBEL & PEMETAAN TUTOR */}
      {tab === "classrooms" && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await apiCall(
                "/api/admin/akademik/classrooms",
                "POST",
                { action: "createClassroom", ...roomForm },
                "Rombel baru berhasil dibuat.",
              );
              if (ok) setRoomForm({ ...roomForm, name: "" });
            }}
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-6"
          >
            <div className="sm:col-span-6">
              <h2 className="font-display text-base font-bold text-slate-900">
                Buat Rombongan Belajar (Rombel) Baru
              </h2>
            </div>
            <select
              value={roomForm.academicYearId}
              onChange={(e) =>
                setRoomForm({ ...roomForm, academicYearId: e.target.value })
              }
              className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
            >
              {data.years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name} ({y.semester})
                </option>
              ))}
            </select>
            <select
              value={roomForm.programId}
              onChange={(e) =>
                setRoomForm({ ...roomForm, programId: e.target.value })
              }
              className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
            >
              {data.programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              required
              value={roomForm.name}
              onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
              placeholder="Nama Rombel (mis. Paket C • Kelas 11B)"
              className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs sm:col-span-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={roomForm.phase}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, phase: e.target.value })
                }
                placeholder="Fase"
                className="min-h-10 rounded-xl border border-slate-300 px-2.5 text-xs"
              />
              <input
                type="number"
                min={1}
                max={12}
                value={roomForm.gradeLevel}
                onChange={(e) =>
                  setRoomForm({
                    ...roomForm,
                    gradeLevel: Number(e.target.value) || 7,
                  })
                }
                placeholder="Kelas"
                className="min-h-10 rounded-xl border border-slate-300 px-2.5 text-xs"
              />
            </div>
            <select
              value={roomForm.waliTutorId}
              onChange={(e) =>
                setRoomForm({ ...roomForm, waliTutorId: e.target.value })
              }
              className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
            >
              <option value="">Tanpa Wali Rombel</option>
              {data.tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  Wali: {t.name}
                </option>
              ))}
            </select>
            <div className="sm:col-span-6">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="h-4 w-4" /> Buat Rombel
              </button>
            </div>
          </form>

          <div className="space-y-4">
            {data.classrooms.map((c) => {
              const programSubjects =
                data.programs.find((p) => p.id === c.programId)?.subjects ?? [];
              const enrolledIds = new Set(c.enrollments.map((e) => e.studentId));
              const availableStudents = data.students.filter(
                (s) => !enrolledIds.has(s.id) && s.status === "AKTIF",
              );

              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-xs font-bold text-teal-700">
                        {c.programName} • {c.academicYearLabel} • Fase {c.phase} (Kelas{" "}
                        {c.gradeLevel})
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {c.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-500">Wali:</label>
                      <select
                        value={c.waliTutorId ?? ""}
                        onChange={(e) =>
                          apiCall(
                            "/api/admin/akademik/classrooms",
                            "POST",
                            {
                              action: "updateClassroom",
                              id: c.id,
                              waliTutorId: e.target.value || null,
                            },
                            `Wali Rombel ${c.name} diperbarui.`,
                          )
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="">Belum ditetapkan</option>
                        {data.tutors.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-5 lg:grid-cols-2">
                    {/* Anggota Rombel */}
                    <div>
                      <p className="text-xs font-bold text-slate-700">
                        Warga Belajar di Rombel ({c.enrollments.length})
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {c.enrollments.map((enr) => (
                          <div
                            key={enr.id}
                            className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                          >
                            <span>
                              <strong>{enr.studentName}</strong>{" "}
                              <span className="font-mono text-slate-500">
                                ({enr.nisn})
                              </span>
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                apiCall(
                                  "/api/admin/akademik/classrooms",
                                  "POST",
                                  { action: "removeEnrollment", enrollmentId: enr.id },
                                  "Warga belajar dikeluarkan dari rombel.",
                                )
                              }
                              className="text-red-600 hover:underline"
                            >
                              Keluarkan
                            </button>
                          </div>
                        ))}
                      </div>
                      {availableStudents.length > 0 && (
                        <div className="mt-2.5 flex gap-2">
                          <select
                            value={enrollSelect[c.id] ?? availableStudents[0].id}
                            onChange={(e) =>
                              setEnrollSelect({
                                ...enrollSelect,
                                [c.id]: e.target.value,
                              })
                            }
                            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          >
                            {availableStudents.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.nisn})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              apiCall(
                                "/api/admin/akademik/classrooms",
                                "POST",
                                {
                                  action: "enrollStudent",
                                  classroomId: c.id,
                                  studentId:
                                    enrollSelect[c.id] ?? availableStudents[0].id,
                                },
                                "Warga belajar dimasukkan ke rombel.",
                              )
                            }
                            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                          >
                            + Masukkan
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Pemetaan Mapel & Tutor */}
                    <div>
                      <p className="text-xs font-bold text-slate-700">
                        Pemetaan Tutor Pengampu Mapel ({c.teachingAssignments.length})
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {c.teachingAssignments.map((ta) => (
                          <div
                            key={ta.id}
                            className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                          >
                            <span>
                              <strong className="text-navy-900">
                                {ta.subjectName}
                              </strong>{" "}
                              → {ta.tutorName}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                apiCall(
                                  "/api/admin/akademik/classrooms",
                                  "POST",
                                  {
                                    action: "removeTeaching",
                                    teachingAssignmentId: ta.id,
                                  },
                                  "Pemetaan tutor dihapus.",
                                )
                              }
                              className="text-red-600 hover:underline"
                            >
                              Hapus
                            </button>
                          </div>
                        ))}
                      </div>
                      {programSubjects.length > 0 && data.tutors.length > 0 && (
                        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <select
                            value={
                              teachSubjectSelect[c.id] ?? programSubjects[0].id
                            }
                            onChange={(e) =>
                              setTeachSubjectSelect({
                                ...teachSubjectSelect,
                                [c.id]: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                          >
                            {programSubjects.map((sub) => (
                              <option key={sub.id} value={sub.id}>
                                {sub.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={teachTutorSelect[c.id] ?? data.tutors[0].id}
                            onChange={(e) =>
                              setTeachTutorSelect({
                                ...teachTutorSelect,
                                [c.id]: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                          >
                            {data.tutors.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              apiCall(
                                "/api/admin/akademik/classrooms",
                                "POST",
                                {
                                  action: "assignTutor",
                                  classroomId: c.id,
                                  subjectId:
                                    teachSubjectSelect[c.id] ??
                                    programSubjects[0].id,
                                  tutorId:
                                    teachTutorSelect[c.id] ?? data.tutors[0].id,
                                },
                                "Tutor pengampu mapel berhasil dipetakan.",
                              )
                            }
                            className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                          >
                            + Petakan
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: DIREKTORI WARGA BELAJAR */}
      {tab === "students" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = editingStudentId
                ? await apiCall(
                    "/api/admin/akademik/students",
                    "PATCH",
                    { studentId: editingStudentId, ...studentForm },
                    "Biodata warga belajar berhasil diperbarui.",
                  )
                : await apiCall(
                    "/api/admin/akademik/students",
                    "POST",
                    studentForm,
                    "Warga belajar baru berhasil ditambahkan.",
                  );
              if (ok) {
                setEditingStudentId(null);
                setStudentForm({
                  name: "",
                  email: "",
                  phone: "",
                  password: "pkbm123",
                  nisn: "",
                  nik: "",
                  birthPlace: "",
                  birthDate: "",
                  motherName: "",
                  address: "",
                  fundingType: "BOP_GRATIS",
                  status: "AKTIF",
                  classroomId: data.classrooms[0]?.id ?? "",
                });
              }
            }}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingStudentId
                  ? "Edit Biodata Warga Belajar"
                  : "Tambah Warga Belajar (Manual)"}
              </h2>
              {editingStudentId && (
                <button
                  type="button"
                  onClick={() => setEditingStudentId(null)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500"
                >
                  <X className="h-3.5 w-3.5" /> Batal
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={studentForm.name}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, name: e.target.value })
                }
                placeholder="Nama Lengkap *"
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs sm:col-span-2"
              />
              {!editingStudentId && (
                <>
                  <input
                    required
                    type="email"
                    value={studentForm.email}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, email: e.target.value })
                    }
                    placeholder="Email Akun LMS *"
                    className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
                  />
                  <input
                    required
                    value={studentForm.password}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, password: e.target.value })
                    }
                    placeholder="Sandi Awal *"
                    className="min-h-10 rounded-xl border border-slate-300 px-3 font-mono text-xs"
                  />
                </>
              )}
              <input
                required
                maxLength={10}
                value={studentForm.nisn}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    nisn: e.target.value.replace(/\D/g, ""),
                  })
                }
                placeholder="NISN (10 digit) *"
                className="min-h-10 rounded-xl border border-slate-300 px-3 font-mono text-xs"
              />
              <input
                required
                maxLength={16}
                value={studentForm.nik}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    nik: e.target.value.replace(/\D/g, ""),
                  })
                }
                placeholder="NIK (16 digit) *"
                className="min-h-10 rounded-xl border border-slate-300 px-3 font-mono text-xs"
              />
              <input
                required
                value={studentForm.birthPlace}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, birthPlace: e.target.value })
                }
                placeholder="Tempat Lahir *"
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
              />
              <input
                required
                type="date"
                value={studentForm.birthDate}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, birthDate: e.target.value })
                }
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
              />
              <input
                required
                value={studentForm.motherName}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, motherName: e.target.value })
                }
                placeholder="Nama Ibu Kandung *"
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
              />
              <input
                value={studentForm.phone}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, phone: e.target.value })
                }
                placeholder="No. WhatsApp"
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
              />
              <select
                value={studentForm.fundingType}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, fundingType: e.target.value })
                }
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
              >
                <option value="BOP_GRATIS">Subsidi BOP Gratis</option>
                <option value="MANDIRI_BERBAYAR">Mandiri / Berbayar</option>
              </select>
              {editingStudentId ? (
                <select
                  value={studentForm.status}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, status: e.target.value })
                  }
                  className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
                >
                  <option value="AKTIF">AKTIF</option>
                  <option value="MUTASI">MUTASI</option>
                  <option value="LULUS">LULUS</option>
                </select>
              ) : (
                <select
                  value={studentForm.classroomId}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, classroomId: e.target.value })
                  }
                  className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
                >
                  <option value="">Belum masuk rombel</option>
                  {data.classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <textarea
                required
                rows={2}
                value={studentForm.address}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, address: e.target.value })
                }
                placeholder="Alamat Domisili *"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="h-4 w-4" />
              {editingStudentId ? "Simpan Perubahan" : "Simpan Warga Belajar"}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {data.students.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-sm font-bold text-slate-900">
                        {s.name}
                      </p>
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                        {s.fundingType === "BOP_GRATIS" ? "BOP Gratis" : "Mandiri"}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {s.status}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                      NISN: {s.nisn} • NIK: {s.nik}
                    </p>
                    <p className="text-xs text-slate-500">
                      Ibu: {s.motherName} • {s.email} • Rombel:{" "}
                      {s.classrooms.join(", ") || "Belum ditempatkan"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStudentId(s.id);
                      setStudentForm({
                        name: s.name,
                        email: s.email,
                        phone: s.phone,
                        password: "",
                        nisn: s.nisn,
                        nik: s.nik,
                        birthPlace: s.birthPlace,
                        birthDate: s.birthDate,
                        motherName: s.motherName,
                        address: s.address,
                        fundingType: s.fundingType,
                        status: s.status,
                        classroomId: "",
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: DIREKTORI TUTOR */}
      {tab === "tutors" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = editingTutorId
                ? await apiCall(
                    "/api/admin/akademik/tutors",
                    "PATCH",
                    { tutorId: editingTutorId, ...tutorForm },
                    "Profil tutor berhasil diperbarui.",
                  )
                : await apiCall(
                    "/api/admin/akademik/tutors",
                    "POST",
                    tutorForm,
                    "Tutor baru berhasil ditambahkan.",
                  );
              if (ok) {
                setEditingTutorId(null);
                setTutorForm({
                  name: "",
                  email: "",
                  phone: "",
                  password: "pkbm123",
                  nuptk: "",
                  education: "",
                  specialization: "",
                  bio: "",
                  isActive: true,
                });
              }
            }}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingTutorId ? "Edit Profil Tutor" : "Tambah Tutor Baru"}
              </h2>
              {editingTutorId && (
                <button
                  type="button"
                  onClick={() => setEditingTutorId(null)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500"
                >
                  <X className="h-3.5 w-3.5" /> Batal
                </button>
              )}
            </div>

            <input
              required
              value={tutorForm.name}
              onChange={(e) => setTutorForm({ ...tutorForm, name: e.target.value })}
              placeholder="Nama & Gelar (mis. Dewi Lestari, S.Pd.) *"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
            {!editingTutorId && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  type="email"
                  value={tutorForm.email}
                  onChange={(e) =>
                    setTutorForm({ ...tutorForm, email: e.target.value })
                  }
                  placeholder="Email Login Tutor *"
                  className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
                />
                <input
                  required
                  value={tutorForm.password}
                  onChange={(e) =>
                    setTutorForm({ ...tutorForm, password: e.target.value })
                  }
                  placeholder="Kata Sandi Awal *"
                  className="min-h-10 rounded-xl border border-slate-300 px-3 font-mono text-xs"
                />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={tutorForm.nuptk}
                onChange={(e) =>
                  setTutorForm({ ...tutorForm, nuptk: e.target.value })
                }
                placeholder="NUPTK (Opsional)"
                className="min-h-10 rounded-xl border border-slate-300 px-3 font-mono text-xs"
              />
              <input
                value={tutorForm.phone}
                onChange={(e) =>
                  setTutorForm({ ...tutorForm, phone: e.target.value })
                }
                placeholder="No. HP / WhatsApp"
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"
              />
            </div>
            <input
              required
              value={tutorForm.education}
              onChange={(e) =>
                setTutorForm({ ...tutorForm, education: e.target.value })
              }
              placeholder="Pendidikan Terakhir (mis. S1 Pendidikan Matematika) *"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
            <input
              required
              value={tutorForm.specialization}
              onChange={(e) =>
                setTutorForm({ ...tutorForm, specialization: e.target.value })
              }
              placeholder="Spesialisasi Mapel / P5 *"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-xs"
            />
            <textarea
              required
              rows={3}
              value={tutorForm.bio}
              onChange={(e) => setTutorForm({ ...tutorForm, bio: e.target.value })}
              placeholder="Profil singkat (tampil di halaman Profil & Legalitas publik) *"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="h-4 w-4" />
              {editingTutorId ? "Simpan Perubahan Tutor" : "Tambah Tutor"}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {data.tutors.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      {t.name}
                    </p>
                    <p className="text-xs font-semibold text-teal-700">
                      {t.specialization}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {t.education} • NUPTK: {t.nuptk || "-"} • {t.email}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">{t.bio}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTutorId(t.id);
                      setTutorForm({
                        name: t.name,
                        email: t.email,
                        phone: t.phone,
                        password: "",
                        nuptk: t.nuptk,
                        education: t.education,
                        specialization: t.specialization,
                        bio: t.bio,
                        isActive: t.isActive,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
