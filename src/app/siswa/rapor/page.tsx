import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, Download, ShieldCheck, ExternalLink, Clock } from "lucide-react";
import { getRequestOrigin, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateTotalSkk,
  formatDateId,
  pickActiveEnrollment,
  type LearningMode,
} from "@/lib/skk";
import { generateQrDataUri } from "@/lib/qr";

export const dynamic = "force-dynamic";

export default async function SiswaRaporPage() {
  const session = await getSession();
  if (!session || session.role !== "WARGA_BELAJAR") redirect("/masuk");

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      user: true,
      progress: true,
      attendances: { include: { session: true } },
      digitalDocuments: {
        where: { docType: "RAPOR" },
        orderBy: { createdAt: "desc" },
      },
      enrollments: {
        where: { status: "AKTIF" },
        include: {
          reportCard: { include: { digitalDocument: true } },
          classroom: {
            include: {
              program: true,
              academicYear: true,
              waliTutor: { include: { user: true } },
              teachingAssignments: {
                include: {
                  subject: true,
                  modules: { where: { isPublished: true } },
                  sessions: true,
                  subjectGrades: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!student) redirect("/masuk");

  const origin = await getRequestOrigin();
  const activeEnrollment = pickActiveEnrollment(student.enrollments);
  const classroom = activeEnrollment?.classroom;
  const reportCard = activeEnrollment?.reportCard;
  const linkedDoc =
    reportCard?.digitalDocument ?? student.digitalDocuments[0] ?? null;

  const subjectRows = (classroom?.teachingAssignments ?? []).map((ta) => {
    const sg = ta.subjectGrades.find((g) => g.studentId === student.id);
    const modMap = new Map(ta.modules.map((m) => [m.id, m]));
    const sessIds = new Set(ta.sessions.map((s) => s.id));
    const acts: Array<{ mode: LearningMode; jp: number }> = [];

    for (const p of student.progress) {
      const m = modMap.get(p.moduleId);
      if (m) acts.push({ mode: "MANDIRI", jp: m.estimatedJp });
    }
    for (const att of student.attendances) {
      if (att.status === "HADIR" && sessIds.has(att.sessionId)) {
        acts.push({
          mode: att.session.mode as LearningMode,
          jp: att.session.durationJp,
        });
      }
    }

    return {
      id: ta.id,
      subjectName: ta.subject.name,
      category: ta.subject.category,
      targetSkk: ta.subject.targetSkk,
      achievedSkk: calculateTotalSkk(acts),
      finalScore: sg?.finalScore ?? null,
      predicate: sg?.predicate ?? null,
      competencyNote: sg?.competencyNote ?? "Menunggu rekap nilai akhir tutor.",
    };
  });

  const totalTargetSkk = subjectRows.reduce((s, r) => s + r.targetSkk, 0);
  const totalAchievedSkk =
    Math.round(subjectRows.reduce((s, r) => s + r.achievedSkk, 0) * 100) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Hasil Evaluasi Kurikulum Merdeka Kesetaraan
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Rekap Nilai, Capaian SKK & E-Rapor PDF
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {classroom
              ? `${classroom.name} • Semester ${classroom.academicYear.semester} ${classroom.academicYear.name}`
              : "Belum terdaftar pada rombel aktif"}
          </p>
        </div>

        <div className="rounded-xl bg-navy-50 px-4 py-2.5 text-right">
          <p className="flex items-center justify-end gap-1 text-xs font-bold text-navy-900">
            <Award className="h-3.5 w-3.5 text-teal-700" /> Total Beban SKK
          </p>
          <p className="font-mono text-lg font-extrabold text-navy-900">
            {totalAchievedSkk} / {totalTargetSkk} SKK
          </p>
        </div>
      </div>

      {/* Kartu Unduh E-Rapor Resmi */}
      {linkedDoc && (
        <section
          className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
            linkedDoc.status === "VALID"
              ? "border-emerald-200 bg-emerald-50/70"
              : "border-amber-200 bg-amber-50/70"
          }`}
        >
          <div className="flex items-start gap-3.5">
            {linkedDoc.status === "VALID" && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={generateQrDataUri(`${origin}/verifikasi/${linkedDoc.verifyCode}`)}
                alt="QR E-Rapor"
                className="h-16 w-16 shrink-0 rounded-xl border border-emerald-200 bg-white p-1"
              />
            )}
            <div>
              <div className="flex items-center gap-2">
                {linkedDoc.status === "VALID" ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-700" />
                ) : (
                  <Clock className="h-5 w-5 text-amber-700" />
                )}
                <h2 className="font-display text-base font-bold text-slate-900">
                  {linkedDoc.title}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-700">
                No. {linkedDoc.docNumber} • Kode QR:{" "}
                <span className="font-mono font-bold">
                  {linkedDoc.verifyCode}
                </span>
              </p>
              <p className="text-xs text-slate-600">
                {linkedDoc.status === "VALID"
                  ? `Disahkan Kepala PKBM (${linkedDoc.approvedBy ?? "-"}) pada ${
                      linkedDoc.approvedAt
                        ? formatDateId(linkedDoc.approvedAt)
                        : "-"
                    }`
                  : "Menunggu pengesahan & tanda tangan QR Kepala PKBM."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {linkedDoc.status === "VALID" && (
              <a
                href={`/api/documents/pdf/${encodeURIComponent(linkedDoc.verifyCode)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Download className="h-4 w-4" />
                Unduh E-Rapor PDF Resmi
              </a>
            )}
            <Link
              href={`/verifikasi/${encodeURIComponent(linkedDoc.verifyCode)}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Verifikasi Publik <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* Tabel Nilai Mata Pelajaran */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-base font-bold text-slate-900">
          Rincian Nilai Akhir & Deskripsi Capaian Kompetensi
        </h2>

        <div className="mt-4 space-y-3">
          {subjectRows.map((row) => (
            <div
              key={row.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      row.category === "PEMBERDAYAAN_P5"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-navy-50 text-navy-900"
                    }`}
                  >
                    {row.category === "PEMBERDAYAAN_P5"
                      ? "Pemberdayaan & Keterampilan (P5)"
                      : "Mata Pelajaran Umum"}
                  </span>
                  <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                    {row.subjectName}
                  </h3>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-teal-700">
                    SKK: {row.achievedSkk}/{row.targetSkk}
                  </span>
                  <span className="rounded-xl bg-navy-900 px-3 py-1.5 font-mono text-sm font-extrabold text-white">
                    {row.finalScore !== null
                      ? `${row.finalScore} (${row.predicate})`
                      : "Belum Final"}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-700">{row.competencyNote}</p>
            </div>
          ))}
        </div>

        {reportCard && (
          <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/60 p-4 text-xs text-teal-950">
            <p className="font-bold">
              Catatan Wali Rombel ({classroom?.waliTutor?.user.name ?? "Tutor"}):
            </p>
            <p className="mt-1">{reportCard.waliNotes}</p>
            {reportCard.p5Notes && (
              <p className="mt-1.5">
                <strong>Catatan Projek P5:</strong> {reportCard.p5Notes}
              </p>
            )}
            {reportCard.promotionDecision && (
              <p className="mt-1.5 font-bold text-teal-800">
                Keputusan: {reportCard.promotionDecision}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
