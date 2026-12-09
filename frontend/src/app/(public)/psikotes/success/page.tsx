/** Redireksi rute lama /psikotes/success ke katalog layanan psikotes. */
import { redirect } from "next/navigation"

export default function PsikotesSuccessPage() {
  redirect("/layanan?category=02")
}
