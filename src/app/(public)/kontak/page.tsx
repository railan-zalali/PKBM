import { HelpCircle, MapPin, Phone, Mail, Clock, MessageCircle, ChevronDown } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function KontakPage() {
  const [institution, faqs] = await Promise.all([
    prisma.institutionSetting.findUnique({ where: { id: "default" } }),
    prisma.faqItem.findMany({ orderBy: { orderIndex: "asc" } }),
  ]);

  const waUrl = `https://wa.me/${institution?.whatsapp ?? "6281234567890"}?text=${encodeURIComponent(
    "Halo Admin PKBM Tunas Mandiri, saya ingin bertanya tentang pendaftaran Paket B / Paket C.",
  )}`;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Pusat Bantuan & Sekretariat
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
          Pertanyaan Umum (FAQ) & Kontak Lembaga
        </h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-7">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
            <HelpCircle className="h-5 w-5 text-navy-900" />
            Pertanyaan yang Sering Diajukan
          </h2>
          {faqs.map((faq) => (
            <details
              key={faq.id}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display text-sm font-bold text-slate-900">
                <span>{faq.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180 group-open:text-navy-900" />
              </summary>
              <p className="mt-2.5 text-sm text-slate-600">{faq.answer}</p>
            </details>
          ))}
        </section>

        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Sekretariat {institution?.name}
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <span>{institution?.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-teal-700" />
                <span>{institution?.phone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-teal-700" />
                <span>{institution?.email}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <span>{institution?.serviceHours}</span>
              </li>
            </ul>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <MessageCircle className="h-4 w-4" />
              Chat WhatsApp Admin PKBM
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
