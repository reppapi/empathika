/** Redireksi rute lama /psikotes/pending ke katalog layanan psikotes. */
import { redirect } from "next/navigation"

export default function PsikotesPendingPage() {
  redirect("/layanan?category=02")
}
