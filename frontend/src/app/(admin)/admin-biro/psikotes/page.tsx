import { Suspense } from "react"
import AdminPsikotesClient from "@/features/psikotes/components/admin/AdminPsikotesClient"
import BiroLoadingState from "@/components/shared/BiroLoadingState"

export const metadata = {
  title: "Data Klien Psikotes - Admin Tenant Empathika",
  description: "Pantau data klien dan hasil pengerjaan asesmen psikotes tenant mitra Empathika",
}

export default function BiroPsikotesPage() {
  return (
    <Suspense
      fallback={<BiroLoadingState message="Memuat data peserta psikotes tenant..." minHeight="min-h-[50vh]" />}
    >
      <AdminPsikotesClient isBiroContext={true} />
    </Suspense>
  )
}

