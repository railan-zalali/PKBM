"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  Download,
  Sparkles,
} from "lucide-react";

export interface KepalaDocItem {
  id: string;
  docType: string;
  docNumber: string;
  verifyCode: string;
  title: string;
  recipientName: string;
  programName: string;
  status: string;
  approvedBy: string | null;
  qrDataUri: string;
}

export function KepalaApprovalList({
  documents,
}: {
  documents: KepalaDocItem[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingCount = documents.filter(
    (d) => d.status === "PENDING_APPROVAL",
  ).length;

  async function handleAction(id: string, status: "VALID" | "REVOKED") {
    setBusyId(id);
    try {
      const res = await fetch(`/api/kepala/documents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {pendingCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4">
          <p className="text-xs font-semibold text-teal-950">
            Terdapat <strong>{pendingCount} dokumen</strong> menunggu tanda
            tangan elektronik QR Kepala PKBM.
          </p>
          <button
            type="button"
            disabled={busyId !== null}
            onClick={() => handleAction("batch", "VALID")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Setujui Batch Semua Pending ({pendingCount})
          </button>
        </div>
      )}

      <div className="space-y-3">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={doc.qrDataUri}
                alt={doc.verifyCode}
                className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 p-1"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-navy-900">
                    {doc.verifyCode}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      doc.status === "VALID"
                        ? "bg-emerald-50 text-emerald-700"
                        : doc.status === "REVOKED"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
                <p className="mt-1 font-display text-sm font-bold text-slate-900">
                  {doc.title}
                </p>
                <p className="text-xs text-slate-600">
                  {doc.recipientName} • {doc.programName} • No. {doc.docNumber}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/documents/pdf/${encodeURIComponent(doc.verifyCode)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-navy-900 px-3 text-xs font-semibold text-navy-900 hover:bg-navy-50"
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </a>
              <Link
                href={`/verifikasi/${encodeURIComponent(doc.verifyCode)}`}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Cek Publik
              </Link>
              {doc.status !== "VALID" && doc.status !== "DRAFT_REQUEST" && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleAction(doc.id, "VALID")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Setujui & TTD QR
                </button>
              )}
              {doc.status === "VALID" && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleAction(doc.id, "REVOKED")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cabut
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
