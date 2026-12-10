import Link from "next/link";
import { GraduationCap, MapPin, Phone, Mail, ShieldCheck } from "lucide-react";

export function PublicFooter({
  institution,
}: {
  institution: {
    name: string;
    npsn: string;
    accreditation: string;
    accreditationNumber: string;
    address: string;
    phone: string;
    email: string;
    serviceHours: string;
  };
}) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-base font-bold">{institution.name}</p>
              <p className="text-xs text-slate-400">Pendidikan Kesetaraan Resmi</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-400">
            Menyelenggarakan Program Paket B (setara SMP) dan Paket C (setara SMA)
            berbasis Kurikulum Merdeka & Blended Learning yang diakui negara.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-teal-700/60 bg-teal-950/60 px-3 py-2 text-xs text-teal-200">
            <ShieldCheck className="h-4 w-4 shrink-0 text-teal-400" />
            <span>
              NPSN {institution.npsn} • Akreditasi {institution.accreditation}
            </span>
          </div>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
            Menu Utama
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/profil" className="hover:text-white">
                Profil & Legalitas BAN-PDM
              </Link>
            </li>
            <li>
              <Link href="/program" className="hover:text-white">
                Program Paket B, Paket C & Biaya BOP
              </Link>
            </li>
            <li>
              <Link href="/ppdb" className="hover:text-white">
                Formulir PPDB Online
              </Link>
            </li>
            <li>
              <Link href="/ppdb/lacak" className="hover:text-white">
                Lacak Status Pendaftaran
              </Link>
            </li>
            <li>
              <Link href="/verifikasi" className="hover:text-white">
                Verifikasi Keaslian Surat & E-Rapor (QR)
              </Link>
            </li>
            <li>
              <Link href="/masuk" className="hover:text-white">
                Masuk Portal LMS / Admin
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
            Sekretariat & Layanan
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-400">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
              <span>{institution.address}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-teal-400" />
              <span>{institution.phone}</span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-teal-400" />
              <span>{institution.email}</span>
            </li>
            <li className="text-xs text-slate-400">{institution.serviceHours}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800 px-4 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {institution.name} • {institution.accreditationNumber}
      </div>
    </footer>
  );
}
