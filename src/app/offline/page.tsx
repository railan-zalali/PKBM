import Link from "next/link";
import { WifiOff, Home } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <WifiOff className="h-7 w-7" />
        </span>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Anda Sedang Luring (Offline)
        </h1>
        <p className="text-sm text-slate-600">
          Koneksi internet di perangkat Anda sedang terputus. Halaman modul
          materi yang sudah pernah Anda buka sebelumnya tetap dapat dibaca tanpa
          sinyal, dan jawaban CBT yang sedang dikerjakan tetap aman tersimpan di
          memori HP.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <Home className="h-4 w-4" />
            Muat Ulang / Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
