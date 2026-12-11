import VerifikasiPage from "../page";

export const dynamic = "force-dynamic";

export default async function VerifikasiKodeDeepLinkPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  return <VerifikasiPage searchParams={Promise.resolve({ kode })} />;
}
