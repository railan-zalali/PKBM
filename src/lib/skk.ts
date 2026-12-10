/**
 * Konversi beban belajar Pendidikan Kesetaraan (Kurikulum Merdeka PKBM):
 * 1 SKK = 1 JP Tatap Muka | 2 JP Tutorial | 3 JP Kegiatan Mandiri
 */
export type LearningMode = "TATAP_MUKA" | "TUTORIAL" | "MANDIRI";

export function jpToSkk(mode: LearningMode, jp: number): number {
  if (jp <= 0) return 0;
  switch (mode) {
    case "TATAP_MUKA":
      return jp;
    case "TUTORIAL":
      return jp / 2;
    case "MANDIRI":
      return jp / 3;
  }
}

export function calculateTotalSkk(
  activities: Array<{ mode: LearningMode; jp: number }>,
): number {
  const sum = activities.reduce((acc, item) => acc + jpToSkk(item.mode, item.jp), 0);
  return Math.round(sum * 100) / 100;
}

export function formatRupiah(amount: number): string {
  if (amount <= 0) return "Gratis (Subsidi BOP)";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateId(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}
