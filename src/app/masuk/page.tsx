import Link from "next/link";
import { GraduationCap, ArrowLeft } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Website PKBM
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
              <GraduationCap className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-display text-xl font-extrabold text-slate-900">
                Masuk Portal PKBM
              </h1>
              <p className="text-xs text-slate-500">
                Warga Belajar • Tutor • Admin/Operator • Kepala PKBM
              </p>
            </div>
          </div>

          <LoginForm nextPath={params.next} />
        </div>
      </div>
    </div>
  );
}
