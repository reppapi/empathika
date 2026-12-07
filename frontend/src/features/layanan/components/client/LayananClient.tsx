"use client"

import { useState, useEffect, useRef } from "react"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { useSearchParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { CATEGORIES, WORKSHOP_SERVICES, SEMINAR_SERVICES } from "../../data/layananData"
import { WORKSHOP_DETAILS_DATA } from "../../data/workshopData"
import { type AdminLayananItem } from "../../data/adminLayananData"
import { psikotesService } from "@/services/psikotes.service"
import { layananService } from "@/services/layanan.service"
import { useTenantContext } from "@/context/TenantContext"
import ClientErrorState from "@/components/shared/ClientErrorState"
import AsesmenKatalogSection from "./AsesmenKatalogSection"

export default function LayananClient({ initialCategory }: { initialCategory?: string }) {
  const { isBiro, biroProfile, withBiro } = useTenantContext()
  const themeBaseColor =
    isBiro && biroProfile?.warna_tema
      ? biroProfile.warna_tema
      : "var(--biro-theme-color, #561269)"
  const searchParams = useSearchParams()
  const categoryQuery = searchParams.get("category")
  const [activeCategory, setActiveCategory] = useState<string>(() => {
    if (initialCategory) return initialCategory
    if (categoryQuery) return categoryQuery
    return "01"
  })
  const [storedAdminLayanan, setStoredAdminLayanan] = useState<AdminLayananItem[]>([])
  const [psikotesFilter, setPsikotesFilter] = useState<"ALL" | "GRATIS" | "BERBAYAR">("ALL")
  const scrollRef = useRef<HTMLDivElement>(null)

  const {
    data: liveLayananData,
    isLoading: loadingLayanan,
    isError: isLayananError,
    refetch: refetchLayanan,
  } = useQuery({
    queryKey: ["layanan", "all"],
    queryFn: async () => {
      const res = await layananService.getAll()
      return Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
    },
    staleTime: 5 * 60 * 1000,
  })
  const liveLayanan = liveLayananData || []

  const {
    data: psikotesData,
    isLoading: loadingPsikotes,
    isError: isPsikotesError,
    refetch: refetchPsikotes,
  } = useQuery({
    queryKey: ["psikotes", "published"],
    queryFn: async () => {
      const res = await psikotesService.getList({ status: "PUBLISHED" })
      return res?.data && res.data.length > 0 ? res.data : []
    },
    staleTime: 0,
  })
  const publishedPsikotes = psikotesData || []

  useEffect(() => {
    const handleSync = () => {
      refetchLayanan()
      refetchPsikotes()
    }

    window.addEventListener("storage", handleSync)

    return () => {
      window.removeEventListener("storage", handleSync)
    }
  }, [refetchLayanan, refetchPsikotes])

  useEffect(() => {
    if (categoryQuery) {
      setActiveCategory(categoryQuery)
      if (typeof window !== "undefined") {
        sessionStorage.setItem("empathika_client_selected_category", categoryQuery)
      }
    } else if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("empathika_client_selected_category")
      if (saved && saved !== activeCategory) {
        setActiveCategory(saved)
      }
    }
  }, [categoryQuery])

  const handleCategoryChange = (id: string) => {
    if (id === activeCategory) return
    setActiveCategory(id)
    if (typeof window !== "undefined") {
      sessionStorage.setItem("empathika_client_selected_category", id)
      window.history.pushState(null, "", withBiro(`/layanan?category=${id}`))
    }
    // Reset scroll posisi konten ke paling atas secara instan & rapi
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" })
  }

  // Cari banner foto kustom dari dashboard Admin Layanan jika telah dimasukkan
  const resolveBanner = (service: any) => {
    if (storedAdminLayanan && storedAdminLayanan.length > 0) {
      const titleLower = (service.bottomTitle || service.topTitle || "").toLowerCase().trim()
      const match = storedAdminLayanan.find((item) => {
        if (item.status === "Nonaktif") return false
        const name = item.layanan.toLowerCase().trim()
        return name === titleLower || titleLower.includes(name) || name.includes(titleLower)
      })
      if (match?.bannerUrl && match.bannerUrl.trim().length > 0) {
        return match.bannerUrl.trim()
      }
      if (match?.foto_kegiatan && Array.isArray(match.foto_kegiatan) && match.foto_kegiatan[0]) {
        return match.foto_kegiatan[0].trim()
      }
    }
    return service.bannerUrl || null
  }

  const renderServiceCard = (service: any, idx: number) => {
    const banner = resolveBanner(service)

    const baseHref = service.href || (
      activeCategory === "01"
        ? "/booking"
        : activeCategory === "02"
        ? "/layanan/psikotes"
        : activeCategory === "03"
        ? "/layanan/workshop/seft"
        : activeCategory === "04"
        ? "/layanan/seminar"
        : `/asesmen?paket=${encodeURIComponent(service.bottomTitle)}`
    )

    const rawDestination =
      activeCategory === "05" && banner && !baseHref.includes("&banner=")
        ? `${baseHref}${baseHref.includes("?") ? "&" : "?"}banner=${encodeURIComponent(banner)}`
        : baseHref

    const destinationHref = withBiro(rawDestination)

    return (
      <div key={idx} className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-xl transition-all duration-300 group flex flex-col h-full">
        <Link
          href={destinationHref as any}
          className={`h-36 sm:h-44 w-full ${service.bgColor || "bg-[#561269]"} overflow-hidden relative shrink-0 block cursor-pointer`}
        >
          {/* Tampilkan foto jika dimasukkan dari admin / banner */}
          {banner ? (
            <div className="absolute inset-0 z-0">
              <Image
                src={banner}
                alt={service.bottomTitle || service.topTitle}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                unoptimized
              />
            </div>
          ) : (
            <>
              {/* Shapes bawaan jika belum ada foto kustom */}
              {service.shape === "circles" && (
                <div className="absolute -bottom-4 right-0 opacity-40 mix-blend-overlay">
                  <svg width="200" height="150" viewBox="0 0 200 150" fill="none"><circle cx="150" cy="100" r="80" fill="white" /><circle cx="50" cy="120" r="50" fill="white" /></svg>
                </div>
              )}
              {service.shape === "circles-dark" && (
                <div className="absolute -bottom-4 right-0 opacity-20 mix-blend-overlay">
                  <svg width="200" height="150" viewBox="0 0 200 150" fill="none"><circle cx="150" cy="100" r="80" fill="black" /><circle cx="50" cy="120" r="50" fill="black" /></svg>
                </div>
              )}
              {service.shape === "heart" && (
                <div className="absolute bottom-4 right-10">
                  <svg className="w-16 h-16 text-pink-300 fill-current" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
                </div>
              )}

              <div className="absolute inset-0 flex items-start p-6 z-10">
                <div className="text-left w-full">
                  <h3 className={`${service.titleColor || "text-white"} font-extrabold text-[22px] sm:text-[28px] leading-[1.1] mb-2 drop-shadow-md uppercase`}>
                    {service.topTitle}
                  </h3>
                  {service.topSubtitle && (
                    <p className={`${service.titleColor || "text-gray-200"} text-xs sm:text-sm font-medium drop-shadow-sm opacity-90`}>
                      {service.topSubtitle}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </Link>

        <div className="p-5 sm:p-6 flex flex-col flex-1">
          <Link
            href={destinationHref as any}
            onClick={() => {
              if (typeof window !== "undefined") {
                sessionStorage.setItem("empathika_client_selected_category", activeCategory)
                if (service.bottomTitle) {
                  localStorage.setItem("empathika_last_selected_layanan", service.bottomTitle)
                }
              }
            }}
            className="block group-hover:text-[#561269] transition-colors"
          >
            <h3 className="font-bold text-lg sm:text-xl text-gray-900 mb-2 leading-tight line-clamp-2">{service.bottomTitle}</h3>
          </Link>
          <p className="text-gray-500 text-xs sm:text-sm leading-relaxed mb-6 line-clamp-2">{service.bottomDescription}</p>

          <div className="mt-auto pt-2">
            <Link
              href={destinationHref as any}
              onClick={() => {
                if (typeof window !== "undefined") {
                  sessionStorage.setItem("empathika_client_selected_category", activeCategory)
                  if (service.bottomTitle) {
                    localStorage.setItem("empathika_last_selected_layanan", service.bottomTitle)
                  }
                }
              }}
              className="w-full flex items-center justify-center py-2.5 sm:py-3 rounded-full bg-[#EAB308] text-black font-bold text-xs sm:text-sm hover:bg-yellow-500 transition-colors shadow-sm"
            >
              {service.btnText}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden bg-[#FAF9FC] font-poppins pb-16 lg:pb-24">
      {/* ── Hiasan Latar Belakang Minimalis: Flowing Wave & Soft Dot Matrix (Clean Look) ── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
        {/* Pola titik halus (dot matrix) yang memudar lembut di sisi kanan atas */}
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage: `radial-gradient(color-mix(in srgb, ${themeBaseColor} 18%, transparent) 1.25px, transparent 1.25px)`,
            backgroundSize: "28px 28px",
            maskImage: "radial-gradient(ellipse 75% 65% at 80% 20%, black 15%, transparent 75%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 65% at 80% 20%, black 15%, transparent 75%)",
          }}
        />

        {/* Gelombang organik lembut & garis kontur halus yang mengalir di belakang konten */}
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          fill="none"
        >
          {/* Lapisan gelombang transparan bernuansa warna tema */}
          <path
            d="M -80 640 C 220 520, 480 760, 820 620 C 1120 495, 1300 320, 1520 380 L 1520 960 L -80 960 Z"
            style={{ fill: `color-mix(in srgb, ${themeBaseColor} 4%, transparent)` }}
          />
          {/* Garis kontur tipis mengikuti alur gelombang */}
          <path
            d="M -60 580 C 260 455, 510 705, 860 560 C 1140 445, 1310 270, 1500 330"
            style={{ stroke: `color-mix(in srgb, ${themeBaseColor} 14%, transparent)` }}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Garis aksen emas tipis yang tenang */}
          <path
            d="M -40 730 C 280 640, 560 810, 920 690 C 1180 605, 1340 490, 1500 520"
            stroke="#EAB308"
            strokeOpacity="0.2"
            strokeWidth="1.25"
            strokeDasharray="6 8"
            strokeLinecap="round"
          />
        </svg>

        {/* Aksen bintang kecil minimalis (4-point sparkle) di area kosong */}
        <svg
          className="hidden lg:block absolute top-28 left-[28%] w-5 h-5"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M12 2L13.8 10.2L22 12L13.8 13.8L12 22L10.2 13.8L2 12L10.2 10.2L12 2Z"
            fill="#EAB308"
            fillOpacity="0.4"
          />
        </svg>
        <svg
          className="hidden lg:block absolute bottom-14 left-[23%] w-3.5 h-3.5"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M12 2L13.8 10.2L22 12L13.8 13.8L12 22L10.2 13.8L2 12L10.2 10.2L12 2Z"
            style={{ fill: `color-mix(in srgb, ${themeBaseColor} 28%, transparent)` }}
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 pt-24 pb-4 lg:pt-[96px] lg:pb-6">

      {/* Container utama */}
      <div className="relative flex h-full flex-col gap-8 lg:block">

        {/* Kolom Kiri: Daftar Kategori (Horizontal di HP, Vertikal di Desktop) */}
        <div className="flex shrink-0 flex-row overflow-x-auto gap-5 pb-2 border-b border-gray-200/80 lg:border-b-0 lg:pb-0 lg:overflow-visible lg:flex-col lg:w-1/3 lg:gap-5">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id
            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className={`group relative flex items-center gap-2 lg:gap-3.5 text-left cursor-pointer py-1.5 lg:py-2.5 shrink-0 transition-all duration-300 ease-out border-b-2 lg:border-b-0 -mb-2 lg:mb-0 ${
                  isActive
                    ? "border-[#561269] lg:translate-x-2"
                    : "border-transparent lg:hover:translate-x-1.5"
                }`}
              >
                <span
                  className={`hidden lg:block w-1 rounded-full transition-all duration-300 shrink-0 ${
                    isActive ? "h-10 bg-[#561269]" : "h-6 bg-transparent"
                  }`}
                />
                <div className="flex flex-row lg:flex-col items-baseline lg:items-start gap-1.5 lg:gap-0">
                  <span
                    className={`font-bold transition-all duration-300 ease-out leading-none ${
                      isActive ? "text-xs lg:text-[26px] text-[#EAB308]" : "text-xs lg:text-[22px] text-[#EAB308]/50 group-hover:text-[#EAB308]/80"
                    }`}
                  >
                    {cat.id}
                  </span>
                  <span
                    style={{
                      color: isActive ? "var(--biro-theme-color, #561269)" : undefined,
                    }}
                    className={`transition-all duration-300 ease-out leading-tight lg:mt-1 whitespace-nowrap ${
                      isActive
                        ? "text-sm lg:text-[32px] font-bold"
                        : "text-sm lg:text-[26px] font-semibold category-tab-inactive group-hover:text-[#561269]"
                    }`}
                  >
                    {cat.title}
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Kolom Kanan: Detail Layanan (BISA SCROLL INTERNAL) */}
        <div className="flex w-full flex-col overflow-visible py-3 lg:absolute lg:top-0 lg:right-0 lg:w-[68%] lg:h-full lg:py-0">
          {/* Card Utama */}
          <div className="flex h-[78vh] min-h-[480px] sm:h-[82vh] lg:h-full lg:min-h-0 flex-col rounded-2xl border border-gray-300 bg-white shadow-[0px_4px_16px_rgba(0,0,0,0.1)] p-4 sm:p-8">

            {/* Header Card Utama - Stabil tanpa re-mount jump */}
            <div className="mb-6 shrink-0">
              <h2 className="text-2xl font-bold text-[#561269] sm:text-3xl">
                {CATEGORIES.find(c => c.id === activeCategory)?.title}
              </h2>
              <p className="mt-1 text-sm font-medium text-[#561269]">
                pilih jenis {CATEGORIES.find(c => c.id === activeCategory)?.title.toLowerCase()} yang anda mau
              </p>
            </div>

            {/* Area Konten Scrollable */}
            <div
              ref={scrollRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain pl-4 -ml-4 pt-4 -mt-4 pr-4 -mr-2 pb-6 custom-scrollbar"
            >
              <div key={`content-${activeCategory}`} className="animate-fade-in">
                {/* 1. Status Error Jika Koneksi Gagal (Konsultasi, Psikotes, Workshop, Seminar, Asesmen) */}
                {(() => {
                  const isCurrentError = activeCategory === "02" ? isPsikotesError : isLayananError
                  if (!isCurrentError) return null

                  return (
                    <ClientErrorState
                      message={
                        activeCategory === "02"
                          ? "Gagal memuat daftar paket psikotes. Silakan periksa koneksi Anda dan coba lagi."
                          : "Gagal memuat daftar layanan. Silakan periksa koneksi Anda dan coba lagi."
                      }
                      onRetry={activeCategory === "02" ? () => refetchPsikotes() : () => refetchLayanan()}
                      isRetrying={activeCategory === "02" ? loadingPsikotes : loadingLayanan}
                    />
                  )
                })()}

                {/* 2. Loading State (Konsultasi, Psikotes, Workshop, Seminar, Asesmen) */}
                {(() => {
                  const isCurrentError = activeCategory === "02" ? isPsikotesError : isLayananError
                  const isCurrentLoading = activeCategory === "02" ? loadingPsikotes : loadingLayanan
                  if (isCurrentError || !isCurrentLoading) return null

                  return (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                      <Loader2 className="w-8 h-8 text-[#561269] animate-spin" />
                      <p className="text-sm text-gray-500 font-medium">
                        {activeCategory === "02" ? "Memuat paket psikotes..." : "Memuat data layanan..."}
                      </p>
                    </div>
                  )
                })()}

                {/* 3. Grid Layanan (Hanya tampil jika tidak error dan tidak loading) */}
                {(() => {
                  const isCurrentError = activeCategory === "02" ? isPsikotesError : isLayananError
                  const isCurrentLoading = activeCategory === "02" ? loadingPsikotes : loadingLayanan
                  if (isCurrentError || isCurrentLoading) return null

                  if (activeCategory === "05") {
                    return <AsesmenKatalogSection />
                  }

                  if (activeCategory === "02") {
                    const mapPsikotesCard = (p: (typeof publishedPsikotes)[number], idx: number) => {
                      const colors = ["bg-[#f48520]", "bg-[#561269]", "bg-[#1c352d]", "bg-[#f0d164]", "bg-[#e31e3d]"]
                      const textColors = ["text-white", "text-white", "text-white", "text-gray-900", "text-white"]
                      const shapes = ["circles", "circles-dark", "heart", "circles", "circles-dark"]
                      const isBerbayar = p.jenis_akses === "BERBAYAR"
                      const plainTentangTes = (p.tentang_tes || "")
                        .split(/\r?\n/)
                        .map((l) => l.trim())
                        .filter((l) => l && !l.startsWith("# "))
                        .map((l) => l.replace(/^##\s+/, "").replace(/^-\s+/, ""))
                        .join(" ")
                        .trim()
                      return {
                        topTitle: p.judul.toUpperCase(),
                        topSubtitle: isBerbayar ? "Offline • Hubungi Admin" : "Online • Gratis",
                        bottomTitle: p.judul,
                        bottomDescription:
                          plainTentangTes ||
                          "Kenali kondisi dirimu dan pahami bagaimana perasaan serta pikiranmu melalui asesmen psikologi terstandar ini.",
                        bgColor: colors[idx % colors.length],
                        titleColor: textColors[idx % textColors.length],
                        btnText: isBerbayar ? "Info & Daftar" : "Ikuti Tes",
                        shape: shapes[idx % shapes.length],
                        href: withBiro ? withBiro(`/psikotes/${p.id}`) : `/psikotes/${p.id}`,
                        bannerUrl: p.banner_url,
                      }
                    }

                    const gratisList = publishedPsikotes.filter((p) => p.jenis_akses !== "BERBAYAR")
                    const berbayarList = publishedPsikotes.filter((p) => p.jenis_akses === "BERBAYAR")

                    if (publishedPsikotes.length === 0) {
                      return (
                        <div className="flex h-full min-h-[200px] items-center justify-center rounded-xl bg-white text-gray-500 shadow-sm border border-gray-100">
                          Belum ada layanan yang tersedia untuk kategori {CATEGORIES.find(c => c.id === activeCategory)?.title}.
                        </div>
                      )
                    }

                    return (
                      <div className="space-y-8">
                        {/* Filter Tab Psikotes (Underline) */}
                        <div className="flex flex-wrap items-center gap-6 border-b border-gray-200">
                          {[
                            { key: "ALL" as const, label: "Semua" },
                            { key: "GRATIS" as const, label: "Psikotes Gratis" },
                            { key: "BERBAYAR" as const, label: "Psikotes Premium" },
                          ].map((tab) => (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => setPsikotesFilter(tab.key)}
                              className={`pb-2.5 text-sm font-semibold transition-all cursor-pointer border-b-2 -mb-px ${
                                psikotesFilter === tab.key
                                  ? "border-[#561269] text-[#561269]"
                                  : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        {(psikotesFilter === "ALL" || psikotesFilter === "GRATIS") && gratisList.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
                            {gratisList.map((p, idx) => renderServiceCard(mapPsikotesCard(p, idx), idx))}
                          </div>
                        )}

                        {(psikotesFilter === "ALL" || psikotesFilter === "BERBAYAR") && berbayarList.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
                            {berbayarList.map((p, idx) => renderServiceCard(mapPsikotesCard(p, idx), idx + 2))}
                          </div>
                        )}
                      </div>
                    )
                  }

                  const currentServices = (() => {

                    // Ambil layanan murni dari database sesuai kategori aktif
                    const catEnum =
                      activeCategory === "01"
                        ? "KONSULTASI"
                        : activeCategory === "03"
                        ? "WORKSHOP"
                        : activeCategory === "04"
                        ? "SEMINAR"
                        : "ASESMEN"

                    // Cek semua item dari kategori ini yang terdaftar di database
                    const allCatItems = liveLayanan.filter(
                      (l) => (l.kategori || "").toUpperCase() === catEnum
                    )

                    // Hanya ambil layanan yang aktif (l.aktif !== false dan status !== "Nonaktif")
                    const dbMatches = allCatItems.filter((l) => {
                      return l.aktif !== false && (l as any).status !== "Nonaktif"
                    })

                    if (dbMatches.length > 0) {
                      const colors = ["bg-[#561269]", "bg-[#f48520]", "bg-[#1c352d]", "bg-[#f0d164]", "bg-[#e31e3d]"]
                      const textColors = ["text-white", "text-white", "text-white", "text-gray-900", "text-white"]
                      const shapes = ["circles", "circles-dark", "heart", "circles", "circles-dark"]

                      return dbMatches.map((item, idx) => {
                        let itemHref: string | undefined = undefined
                        let btnText = "Pilih Layanan"

                        if (activeCategory === "01") {
                          itemHref = withBiro(`/booking?layanan=${encodeURIComponent(item.nama)}`)
                          btnText = "Booking Konsultasi"
                        } else if (activeCategory === "03") {
                          const namaLower = item.nama.toLowerCase()
                          if (namaLower.includes("seft")) {
                            itemHref = withBiro("/layanan/workshop/seft")
                          } else if (namaLower.includes("peer") || namaLower.includes("sebaya") || namaLower.includes("konselor")) {
                            itemHref = withBiro("/layanan/workshop/peer-helper")
                          } else {
                            const foundSlug = Object.keys(WORKSHOP_DETAILS_DATA).find((s) => namaLower.includes(s))
                            itemHref = withBiro(foundSlug ? `/layanan/workshop/${foundSlug}` : `/layanan/workshop/${encodeURIComponent(item.id)}`)
                          }
                          btnText = "Lihat Workshop"
                        } else if (activeCategory === "04") {
                          itemHref = withBiro("/layanan/seminar")
                          btnText = "Lihat Seminar"
                        } else if (activeCategory === "05") {
                          itemHref = withBiro(`/asesmen?paket=${encodeURIComponent(item.nama)}`)
                          btnText = "Pilih Asesmen"
                        }

                        let bannerUrl = item.banner_url
                        const rawFotos = (item as any).foto_kegiatan || (item?.tarif_tenaga_ahli as any)?.foto_kegiatan
                        if (!bannerUrl && Array.isArray(rawFotos) && rawFotos[0]) {
                          bannerUrl = rawFotos[0]
                        }

                        return {
                          topTitle: item.nama.toUpperCase(),
                          topSubtitle: item.metode || "Online/Offline",
                          bottomTitle: item.nama,
                          bottomDescription: item.deskripsi || "Layanan profesional Empathika.",
                          bgColor: colors[idx % colors.length],
                          titleColor: textColors[idx % textColors.length],
                          btnText,
                          shape: shapes[idx % shapes.length],
                          href: itemHref,
                          bannerUrl,
                        }
                      })
                    }

                    // Jika di database sudah ada item kategori ini tapi SEMUANYA dinonaktifkan oleh admin,
                    // jangan tampilkan fallback statis agar tetap tersembunyi sesuai setelan admin!
                    if (allCatItems.length > 0) {
                      return []
                    }

                    // Fallback HANYA jika di database benar-benar belum ada data awal untuk Workshop atau Seminar
                    if (activeCategory === "03" && WORKSHOP_SERVICES.length > 0) {
                      return WORKSHOP_SERVICES.map((ws) => ({
                        ...ws,
                        href: withBiro(ws.href),
                      }))
                    }
                    if (activeCategory === "04" && SEMINAR_SERVICES.length > 0) {
                      return SEMINAR_SERVICES.map((ss) => ({
                        ...ss,
                        href: withBiro(ss.href),
                      }))
                    }

                    return []
                  })()

                  if (currentServices.length > 0) {
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
                        {currentServices.map((item, idx) =>
                          renderServiceCard(item, idx)
                        )}
                      </div>
                    )
                  }

                  return (
                    <div className="flex h-full min-h-[200px] items-center justify-center rounded-xl bg-white text-gray-500 shadow-sm border border-gray-100">
                      Belum ada layanan yang tersedia untuk kategori {CATEGORIES.find(c => c.id === activeCategory)?.title}.
                    </div>
                  )
                })()}
              </div>
            </div>

          </div>
        </div>

      </div>
      </div>
    </div>
  )
}
