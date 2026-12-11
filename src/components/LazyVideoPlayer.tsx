"use client";

import { useState } from "react";
import { Play, ExternalLink } from "lucide-react";

/**
 * Low-bandwidth lazy video embed (PRD §5.2B & §6.1):
 * Defers loading the YouTube / Google Drive iframe until the user explicitly clicks Play.
 */
export function LazyVideoPlayer({
  embedUrl,
  originalUrl,
  title,
}: {
  embedUrl: string;
  originalUrl: string;
  title: string;
}) {
  const [loaded, setLoaded] = useState(false);

  if (!loaded) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-white">
        <div className="text-xs">
          <p className="font-bold">Video Pembelajaran Tersedia</p>
          <p className="text-slate-300">
            Mode Hemat Kuota aktif — video baru dimuat saat tombol dipencet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLoaded(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 text-xs font-semibold text-white hover:bg-amber-800"
          >
            <Play className="h-3.5 w-3.5" />
            Putar Video
          </button>
          <a
            href={originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-white/25 px-3 text-xs font-semibold text-white hover:bg-white/10"
          >
            Aplikasi <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-black">
      <div className="aspect-video w-full">
        <iframe
          src={embedUrl}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>
    </div>
  );
}
