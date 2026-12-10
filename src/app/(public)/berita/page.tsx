import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDateId } from "@/lib/skk";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  { key: "ALL", label: "Semua" },
  { key: "PENGUMUMAN", label: "Pengumuman" },
  { key: "BERITA", label: "Berita" },
  { key: "KEGIATAN_P5", label: "Kegiatan P5" },
];

export default async function BeritaPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  const params = await searchParams;
  const activeCat = params.kategori?.toUpperCase() || "ALL";

  const posts = await prisma.newsPost.findMany({
    where: {
      isPublished: true,
      ...(activeCat !== "ALL" ? { category: activeCat } : {}),
    },
    orderBy: { publishedAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Kabar & Pengumuman Lembaga
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
            Berita, Pengumuman Akademik & Kegiatan P5
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.key}
              href={cat.key === "ALL" ? "/berita" : `/berita?kategori=${cat.key}`}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeCat === cat.key
                  ? "bg-navy-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {cat.label}
            </Link>
          ))}
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Belum ada berita pada kategori ini.
        </div>
      ) : (
        <div className="space-y-5">
          {posts.map((post) => (
            <article
              key={post.id}
              id={post.slug}
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-navy-50 px-3 py-0.5 font-bold text-navy-900">
                  {post.category.replace("_", " ")}
                </span>
                <span className="text-slate-500">
                  {formatDateId(post.publishedAt)}
                </span>
              </div>
              <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
                {post.title}
              </h2>
              <p className="mt-2 text-sm font-medium text-slate-700">
                {post.excerpt}
              </p>
              <p className="mt-3 whitespace-pre-line text-sm text-slate-600">
                {post.content}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
