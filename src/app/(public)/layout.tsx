import { prisma } from "@/lib/prisma";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const institution = await prisma.institutionSetting.findUnique({
    where: { id: "default" },
  });

  const fallback = {
    name: "PKBM Tunas Mandiri",
    npsn: "P9984210",
    accreditation: "A (Unggul)",
    accreditationNumber: "SK BAN-PDM No. 142/BAN-PDM/SK/2024",
    address: "Jl. Pendidikan Raya No. 45, Kota Bandung",
    phone: "(022) 720-4812",
    email: "halo@pkbmtunasmandiri.sch.id",
    serviceHours: "Senin–Sabtu, 08.00–17.00 WIB",
  };

  const info = institution ?? fallback;

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader
        institutionName={info.name}
        npsn={info.npsn}
        accreditation={info.accreditation}
      />
      <main className="flex-1">{children}</main>
      <PublicFooter institution={info} />
    </div>
  );
}
