"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, XCircle, ExternalLink } from "lucide-react";

interface DocItem {
  id: string;
  docType: string;
  docNumber: string;
  verifyCode: string;
  title: string;
  recipientName: string;
  programName: string;
  status: string;
  approvedBy: string | null;
}

export function KepalaApprovalList({ documents }: { documents: DocItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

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
    <div className="space-y-3">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
        >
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

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/verifikasi?kode=${encodeURIComponent(doc.verifyCode)}`}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Cek Publik
            </Link>
            {doc.status !== "VALID" && (
              <button
                type="button"
                disabled={busyId === doc.id}
                onClick={() => handleAction(doc.id, "VALID")}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Setujui & Terbitkan QR
              </button>
            )}
            {doc.status === "VALID" && (
              <button
                type="button"
                disabled={busyId === doc.id}
                onClick={() => handleAction(doc.id, "REVOKED")}
                className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cabut
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
