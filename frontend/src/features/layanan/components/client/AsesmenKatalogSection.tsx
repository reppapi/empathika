"use client"

import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2, Search, Sparkles } from "lucide-react"

interface AsesmenModul {
  id: string
  kategori: string
  judul: string
  deskripsi: string
  urutan?: number
}

const ADMIN_WA_NUMBER = "6287878785498"

const KATEGORI_LIST = [
  "Semua",
  "Kepribadian",
  "Kesehatan Mental",
  "Kognitif",
  "Karier & Minat",
  "Kerja & Kepemimpinan",
] as const

export default function AsesmenKatalogSection() {
  const [searchQuery, setSearchQuery] = useState("")
  const [activeKategori, setActiveKategori] = useState<(typeof KATEGORI_LIST)[number]>("Semua")

  const { data: moduls = [], isLoading, isError, refetch } = useQuery<AsesmenModul[]>({
    queryKey: ["katalog-asesmen"],
    queryFn: async () => {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"
      const response = await fetch(`${baseUrl}/asesmen`)
      if (!response.ok) throw new Error("Gagal memuat katalog asesmen")
      const json = (await response.json()) as { success: boolean; data: AsesmenModul[] }
      return Array.isArray(json?.data) ? json.data : []
    },
    staleTime: 5 * 60 * 1000,
  })

  const filteredModuls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return moduls.filter((m) => {
      const matchCat = activeKategori === "Semua" || m.kategori === activeKategori
      const matchQuery =
        !q || m.judul.toLowerCase().includes(q) || m.deskripsi.toLowerCase().includes(q) || m.kategori.toLowerCase().includes(q)
      return matchCat && matchQuery
    })
  }, [moduls, searchQuery, activeKategori])

  const customWaUrl = `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent(
    "Halo Admin Empathika, saya ingin berdiskusi mengenai kebutuhan asesmen offline / custom."
  )}`

  return (
    <div className="space-y-6">
      {/* Search Bar & Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tes, misalnya minat bakat atau stres"
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white border border-gray-200 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-gray-400 transition"
          />
        </div>
        <span className="text-xs font-medium text-gray-500 shrink-0 px-1">
          {filteredModuls.length} modul
        </span>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {KATEGORI_LIST.map((kat) => {
          const isActive = activeKategori === kat
          return (
            <button
              key={kat}
              type="button"
              onClick={() => setActiveKategori(kat)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition cursor-pointer border ${
                isActive
                  ? "bg-[#561269] text-white border-[#561269]"
                  : "bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:text-[#561269]"
              }`}
            >
              {kat}
            </button>
          )
        })}
      </div>

      {/* Grid Modul */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-sm text-gray-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Memuat katalog asesmen...</span>
        </div>
      ) : isError ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-3">
          <p className="text-sm text-gray-600">Gagal memuat katalog asesmen.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-gray-900 text-white hover:bg-gray-800 transition cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : filteredModuls.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredModuls.map((modul, idx) => {
            const num = String(idx + 1).padStart(2, "0")
            const modulWaUrl = `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent(
              `Halo Admin Empathika, saya tertarik dengan asesmen "${modul.judul}". Mohon informasi jadwal dan detail pelaksanaannya ya.`
            )}`
            return (
              <a
                key={modul.id}
                href={modulWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white rounded-2xl p-5 border border-gray-200/80 hover:border-gray-400 transition-all flex flex-col justify-between gap-3 overflow-hidden"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#561269] bg-purple-50 px-2 py-0.5 rounded-md truncate min-w-0">
                      {modul.kategori}
                    </span>
                    <span className="text-gray-400 font-mono shrink-0">{num}</span>
                  </div>
                  <h3 className="text-sm font-bold text-gray-900 group-hover:text-[#561269] transition-colors leading-snug break-words">
                    {modul.judul}
                  </h3>
                  <p className="text-xs text-gray-500 leading-relaxed break-words line-clamp-3">{modul.deskripsi}</p>
                </div>
              </a>
            )
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-gray-500">
          Modul asesmen tidak ditemukan untuk kata kunci tersebut.
        </div>
      )}

      {/* Banner Konsultasi Asesmen Khusus */}
      <div className="rounded-3xl border border-purple-100 bg-gradient-to-r from-purple-50/80 via-white to-purple-50/30 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-2xs">
        <div className="space-y-1.5 max-w-2xl">
          <h3 className="text-base sm:text-lg font-bold text-gray-900">
            Ingin menyesuaikan alat ukur sesuai kebutuhanmu?
          </h3>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Konsultasikan kebutuhan asesmenmu bersama tim Empathika agar alat ukur yang dipilih lebih tepat guna.
          </p>
        </div>
        <a
          href={customWaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl bg-[#EAB308] text-gray-950 text-xs sm:text-sm font-bold hover:bg-[#CA8A04] transition shadow-sm shrink-0"
        >
          Konsultasi via WhatsApp
        </a>
      </div>

      <p className="text-center text-[11px] text-gray-400">
        Katalog ini menampilkan {moduls.length || 29} modul yang paling sering dipakai. Alat ukur lain dapat diminta sesuai kebutuhan.
      </p>
    </div>
  )
}
