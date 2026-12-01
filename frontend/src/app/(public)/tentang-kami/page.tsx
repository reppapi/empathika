import type { Metadata } from "next"
import { headers } from "next/headers"
import TentangKamiClient from "@/features/tentang-kami/components/client/TentangKamiClient"

export async function generateMetadata(): Promise<Metadata> {
  const biroSlug = headers().get("x-biro-slug")

  if (biroSlug) {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 1200)

      const res = await fetch(`${apiUrl}/biro/public/${encodeURIComponent(biroSlug)}`, {
        signal: controller.signal,
        cache: "no-store",
      })
      clearTimeout(timeoutId)

      if (res.ok) {
        const json = await res.json()
        const namaBiro = json?.data?.nama_biro?.trim()
        if (namaBiro) {
          return {
            title: `Tentang ${namaBiro} - Powered by Empathika`,
            description: `Kenali layanan psikologi dan kolaborasi ${namaBiro} bersama Empathika.`,
          }
        }
      }
    } catch {
      // Fallback ke metadata default jika request backend timeout/gagal
    }
  }

  return {
    title: "Tentang Kami - Empathika",
    description:
      "Ruang yang hadir untuk menemani setiap langkah dalam memahami diri dan terus bertumbuh. Kenali visi, nilai, dan tim profesional Empathika.",
  }
}

export default function TentangKamiPage() {
  return <TentangKamiClient />
}
