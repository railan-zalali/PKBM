import { getRequestOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQrDataUri } from "@/lib/qr";
import { KepalaApprovalList } from "@/components/KepalaApprovalList";

export const dynamic = "force-dynamic";

export default async function KepalaApprovalPage() {
  const [origin, documents] = await Promise.all([
    getRequestOrigin(),
    prisma.digitalDocument.findMany({
      where: { status: { notIn: ["DRAFT_REQUEST", "REJECTED"] } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Otorisasi Tanda Tangan Elektronik QR
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Approval E-Rapor & Surat Keterangan Digital
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Setujui dokumen secara satuan maupun batch. Dokumen yang disetujui
          langsung terkunci (immutable) dan sah diverifikasi di /verifikasi/[kode].
        </p>
      </div>

      <KepalaApprovalList
        documents={documents.map((d) => ({
          ...d,
          qrDataUri: generateQrDataUri(`${origin}/verifikasi/${d.verifyCode}`),
        }))}
      />
    </div>
  );
}
