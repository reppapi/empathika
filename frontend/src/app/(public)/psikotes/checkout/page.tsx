/** Redireksi rute lama /psikotes/checkout ke katalog layanan psikotes. */
import { redirect } from "next/navigation"

export default function PsikotesCheckoutPage() {
  redirect("/layanan?category=02")
}
