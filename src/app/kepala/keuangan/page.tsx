import { Download, ShieldCheck, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateId, formatRupiah } from "@/lib/skk";

export const dynamic = "force-dynamic";

export default async function KepalaKeuanganPage() {
  const [invoices, bopStudents] = await Promise.all([
    prisma.invoice.findMany({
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
    }),
    prisma.studentProfile.findMany({
      where: { status: "AKTIF", fundingType: "BOP_GRATIS" },
      include: {
        user: { select: { name: true } },
        enrollments: {
          where: { status: "AKTIF" },
          include: { classroom: { select: { name: true } } },
        },
      },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const paidTotal = invoices
    .filter((i) => i.status === "PAID")
    .reduce((s, i) => s + i.amount, 0);
  const unpaidTotal = invoices
    .filter((i) => i.status === "UNPAID" || i.status === "WAITING_VERIFICATION")
    .reduce((s, i) => s + i.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Transparansi Kas & Bantuan Pemerintah
          </p>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Ringkasan Keuangan SPP & Penerima BOP
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/kepala/export?report=keuangan&format=pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-xs font-semibold text-white hover:bg-navy-800"
          >
            <Download className="h-3.5 w-3.5" /> Unduh PDF
          </a>
          <a
            href="/api/kepala/export?report=keuangan&format=xlsx"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Excel (.xlsx)
          </a>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Wallet className="h-4 w-4 text-emerald-700" />
            Penerimaan SPP Lunas
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-emerald-700">
            {formatRupiah(paidTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Piutang / Tunggakan Mandiri
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-amber-600">
            {formatRupiah(unpaidTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            Penerima Subsidi BOP
          </p>
          <p className="mt-2 font-display text-xl font-extrabold text-teal-700">
            {bopStudents.length} Warga Belajar
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-display text-base font-bold text-slate-900">
          Rincian Transaksi Tagihan SPP (Read-Only)
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Warga Belajar</th>
                <th className="py-2 pr-4">Rombel</th>
                <th className="py-2 pr-4">Tagihan</th>
                <th className="py-2 pr-4">Nominal</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Tgl Lunas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">
                    {inv.student.user.name}
                  </td>
                  <td className="py-2.5 pr-4">
                    {inv.student.enrollments[0]?.classroom.name ?? "-"}
                  </td>
                  <td className="py-2.5 pr-4">{inv.title}</td>
                  <td className="py-2.5 pr-4 font-mono">
                    {formatRupiah(inv.amount)}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold">{inv.status}</td>
                  <td className="py-2.5 text-slate-500">
                    {inv.paidAt ? formatDateId(inv.paidAt) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-teal-200 bg-teal-50/60 p-5">
        <h2 className="font-display text-base font-bold text-teal-950">
          Daftar Penerima Manfaat Subsidi BOP Kesetaraan ({bopStudents.length})
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {bopStudents.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-xs"
            >
              <span className="font-semibold text-slate-900">
                {s.user.name} ({s.nisn})
              </span>
              <span className="text-teal-700">
                {s.enrollments[0]?.classroom.name ?? "-"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
