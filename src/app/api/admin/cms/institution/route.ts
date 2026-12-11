import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

const institutionSchema = z.object({
  name: z.string().min(3, "Nama lembaga minimal 3 karakter"),
  tagline: z.string().min(5, "Tagline minimal 5 karakter"),
  npsn: z.string().min(6, "NPSN minimal 6 karakter"),
  accreditation: z.string().min(1, "Akreditasi wajib diisi"),
  accreditationNumber: z.string().min(3, "Nomor SK Akreditasi wajib diisi"),
  operationalPermit: z.string().min(3, "Nomor izin operasional wajib diisi"),
  dapodikStatus: z.string().min(3, "Status Dapodik wajib diisi"),
  principalName: z.string().min(3, "Nama Kepala PKBM wajib diisi"),
  address: z.string().min(8, "Alamat lembaga wajib diisi"),
  phone: z.string().min(6, "Nomor telepon wajib diisi"),
  whatsapp: z
    .string()
    .regex(/^62\d{8,14}$/, "Nomor WhatsApp harus diawali 62 (contoh: 6281234567890)"),
  email: z.string().email("Format email tidak valid"),
  serviceHours: z.string().min(4, "Jam layanan wajib diisi"),
  bankAccountInfo: z
    .string()
    .trim()
    .min(6, "Informasi rekening pembayaran SPP wajib diisi")
    .optional()
    .default("Bank BJB / BRI • 0124-8899-2026 a.n. Yayasan PKBM Tunas Mandiri"),
  vision: z.string().min(10, "Visi minimal 10 karakter"),
  mission: z.string().min(10, "Misi minimal 10 karakter"),
});

export async function PATCH(request: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = institutionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data profil tidak valid." },
        { status: 400 },
      );
    }

    const updated = await prisma.institutionSetting.upsert({
      where: { id: "default" },
      update: parsed.data,
      create: { id: "default", ...parsed.data },
    });

    return NextResponse.json({ ok: true, institution: updated });
  } catch (err) {
    console.error("CMS institution update error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan profil lembaga." },
      { status: 500 },
    );
  }
}
