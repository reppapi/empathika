import AdminDetailAsesmenClient from "@/features/asesmen/components/admin/AdminDetailAsesmenClient";

export default async function AdminPsikotesAsesmenDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminDetailAsesmenClient layananId={id} />;
}

