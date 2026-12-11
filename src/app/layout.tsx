import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PKBM Tunas Mandiri — Pendidikan Kesetaraan Paket B & Paket C",
    template: "%s | PKBM Tunas Mandiri",
  },
  description:
    "Website resmi dan LMS Pendidikan Kesetaraan Paket B (setara SMP) & Paket C (setara SMA) berbasis Kurikulum Merdeka, NPSN P9984210, Terakreditasi A BAN-PDM.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#1E3A8A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
