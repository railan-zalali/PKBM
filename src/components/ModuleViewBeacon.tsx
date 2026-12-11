"use client";

import { useEffect, useRef } from "react";

/**
 * Records that a student actually opened a module (PRD §5.2B: "tandai selesai hanya
 * setelah membuka halaman modul"). Fires once after the module is ≥50% visible for 2s.
 * ponytail: visibility is a heuristic, not proof of reading; upgrade = scroll-depth/time tracking.
 */
export function ModuleViewBeacon({
  moduleId,
  alreadyViewed,
  onViewed,
}: {
  moduleId: string;
  alreadyViewed: boolean;
  onViewed?: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (alreadyViewed || !ref.current) return;
    const target = ref.current.parentElement ?? ref.current;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timer = setTimeout(async () => {
            const res = await fetch(`/api/siswa/modules/${moduleId}/view`, { method: "POST" });
            if (res.ok) {
              obs.disconnect();
              onViewed?.();
            }
          }, 2000);
        } else if (timer) {
          clearTimeout(timer);
        }
      },
      { threshold: 0.5 },
    );
    obs.observe(target);
    return () => {
      obs.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [moduleId, alreadyViewed, onViewed]);

  return <span ref={ref} className="hidden" aria-hidden />;
}
