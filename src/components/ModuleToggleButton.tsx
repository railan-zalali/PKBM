"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";

export function ModuleToggleButton({
  moduleId,
  initialCompleted,
}: {
  moduleId: string;
  initialCompleted: boolean;
}) {
  const router = useRouter();
  const [completed, setCompleted] = useState(initialCompleted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/siswa/modules/${moduleId}/toggle`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setCompleted(Boolean(data.completed));
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Gagal memperbarui progres modul.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
        completed
          ? "bg-teal-50 text-teal-700 ring-1 ring-teal-200 hover:bg-teal-100"
          : "bg-navy-900 text-white hover:bg-navy-800"
      }`}
    >
      {completed ? (
        <>
          <CheckCircle2 className="h-4 w-4" />
          Selesai Dipelajari
        </>
      ) : (
        <>
          <Circle className="h-4 w-4" />
          Tandai Selesai (SKK Mandiri)
        </>
      )}
    </button>
    {error && <p className="max-w-56 text-right text-[11px] font-medium text-amber-800">{error}</p>}
    </div>
  );
}
