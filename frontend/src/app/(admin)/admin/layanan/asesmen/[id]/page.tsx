import AdminDetailAsesmenClient from "@/features/layanan/components/admin/AdminDetailAsesmenClient";

export default async function AdminLayananAsesmenDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminDetailAsesmenClient layananId={id} />;
}

