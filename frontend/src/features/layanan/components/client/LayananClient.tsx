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

export default function LayananClient({ initialCategory }: { initialCategory?: string }) {
  const { withBiro } = useTenantContext()
  const searchParams = useSearchParams()
  const categoryQuery = searchParams.get("category")
  const [activeCategory, setActiveCategory] = useState<string>(() => {
    if (initialCategory) return initialCategory
    if (categoryQuery) return categoryQuery
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("empathika_client_selected_category")
      if (saved) return saved
    }
    return "01"
  })
  const [storedAdminLayanan, setStoredAdminLayanan] = useState<AdminLayananItem[]>([])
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
    staleTime: 5 * 60 * 1000,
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
    <div className="relative w-full overflow-hidden font-poppins">
      {/* Dekorasi Latar Halus (Clean Look) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden select-none -z-10" aria-hidden="true">
        {/* Soft ambient glow ungu & emas */}
        <div
          className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full blur-3xl opacity-70"
          style={{ background: "radial-gradient(circle, rgba(86,18,105,0.06) 0%, transparent 70%)" }}
        />
        <div
          className="absolute bottom-8 left-[14%] w-[340px] h-[340px] rounded-full blur-3xl opacity-80"
          style={{ background: "radial-gradient(circle, rgba(234,179,8,0.08) 0%, transparent 70%)" }}
        />
        <div
          className="absolute top-[22%] right-[-60px] w-[380px] h-[380px] rounded-full blur-3xl opacity-60"
          style={{ background: "radial-gradient(circle, rgba(86,18,105,0.05) 0%, transparent 70%)" }}
        />

        {/* Garis lengkung tipis & micro-dot grid minimalis di sisi kiri bawah */}
        <svg
          className="hidden lg:block absolute bottom-6 left-8 w-56 h-56 opacity-90"
          viewBox="0 0 220 220"
          fill="none"
        >
          <path
            d="M 16 140 C 34 185, 86 206, 146 196"
            stroke="#561269"
            strokeOpacity="0.12"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <circle cx="164" cy="186" r="4" stroke="#EAB308" strokeOpacity="0.45" strokeWidth="1.25" />
          <circle cx="24" cy="116" r="2.5" fill="#561269" fillOpacity="0.18" />
          <g fill="#561269" fillOpacity="0.14">
            <circle cx="32" cy="170" r="1.75" />
            <circle cx="46" cy="170" r="1.75" />
            <circle cx="60" cy="170" r="1.75" />
            <circle cx="32" cy="184" r="1.75" />
            <circle cx="46" cy="184" r="1.75" />
            <circle cx="60" cy="184" r="1.75" />
          </g>
        </svg>
      </div>

      <div className="mx-auto w-full max-w-[1200px] px-6 pt-24 pb-4 lg:pt-[96px] lg:pb-3 lg:h-screen lg:overflow-hidden">

      {/* Container utama */}
      <div className="relative flex h-full flex-col gap-8 lg:block">

        {/* Kolom Kiri: Daftar Kategori (TIDAK BISA SCROLL & STABIL TANPA JUMPING) */}
        <div className="flex shrink-0 flex-col gap-3 lg:w-1/3 lg:gap-5">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id
            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className="group relative flex flex-col items-start text-left cursor-pointer h-[76px] lg:h-[84px] justify-center shrink-0 pl-4 transition-all duration-300 ease-out"
              >
                {/* Indikator garis vertikal halus pada kategori aktif */}
                <span
                  style={{
                    backgroundColor: isActive ? "var(--biro-theme-color, #561269)" : undefined,
                  }}
                  className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-full transition-all duration-300 ${
                    isActive ? "h-11 opacity-100" : "h-0 opacity-0 group-hover:h-6 group-hover:bg-[#561269]/25 group-hover:opacity-100"
                  }`}
                />
                <span
                  className={`font-bold transition-all duration-300 ease-out leading-none ${
                    isActive ? "text-[26px] text-[#EAB308]" : "text-[22px] text-[#EAB308]/40 group-hover:text-[#EAB308]/70"
                  }`}
                >
                  {cat.id}
                </span>
                <span
                  style={{
                    color: isActive ? "var(--biro-theme-color, #561269)" : undefined,
                  }}
                  className={`transition-all duration-300 ease-out leading-tight mt-1 ${
                    isActive
                      ? "text-[30px] lg:text-[32px] font-bold"
                      : "text-[24px] lg:text-[26px] font-semibold category-tab-inactive"
                  }`}
                >
                  {cat.title}
                </span>
              </button>
            )
          })}
        </div>

        {/* Kolom Kanan: Detail Layanan (BISA SCROLL INTERNAL) */}
        <div className="flex w-full flex-col overflow-visible py-3 lg:absolute lg:top-0 lg:right-0 lg:w-[62%] lg:h-full lg:py-0">
          {/* Card Utama */}
          <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 backdrop-blur-sm shadow-[0px_6px_24px_rgba(86,18,105,0.07)] p-6 sm:p-8">

            {/* Ornamen sudut kanan atas card yang sangat halus */}
            <div className="pointer-events-none absolute top-0 right-0 w-44 h-32 overflow-hidden select-none" aria-hidden="true">
              <div
                className="absolute -top-12 -right-12 w-36 h-36 rounded-full"
                style={{ background: "radial-gradient(circle, rgba(86,18,105,0.06) 0%, transparent 72%)" }}
              />
              <svg className="absolute top-4 right-5 w-16 h-16 opacity-80" viewBox="0 0 64 64" fill="none">
                <circle cx="48" cy="14" r="4" stroke="#EAB308" strokeOpacity="0.45" strokeWidth="1.25" />
                <circle cx="34" cy="10" r="2" fill="#561269" fillOpacity="0.2" />
                <g fill="#561269" fillOpacity="0.16">
                  <circle cx="40" cy="28" r="1.5" />
                  <circle cx="50" cy="28" r="1.5" />
                  <circle cx="40" cy="38" r="1.5" />
                  <circle cx="50" cy="38" r="1.5" />
                </g>
              </svg>
            </div>

            {/* Header Card Utama - Stabil tanpa re-mount jump */}
            <div className="relative z-10 mb-5 pb-4 border-b border-gray-100 shrink-0">
              <h2 className="text-2xl font-bold text-[#561269] sm:text-3xl">
                {CATEGORIES.find(c => c.id === activeCategory)?.title}
              </h2>
              <p className="mt-1 text-sm font-medium text-[#561269]/80">
                pilih jenis {CATEGORIES.find(c => c.id === activeCategory)?.title.toLowerCase()} yang anda mau
              </p>
            </div>

            {/* Area Konten Scrollable */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto overscroll-contain pl-4 -ml-4 pt-4 -mt-4 pr-4 -mr-2 pb-6 custom-scrollbar"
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

                  const currentServices = (() => {
                    if (activeCategory === "02") {
                      if (publishedPsikotes.length > 0) {
                        return publishedPsikotes.map((p, idx) => {
                          const colors = ["bg-[#f48520]", "bg-[#561269]", "bg-[#1c352d]", "bg-[#f0d164]", "bg-[#e31e3d]"]
                          const textColors = ["text-white", "text-white", "text-white", "text-gray-900", "text-white"]
                          const shapes = ["circles", "circles-dark", "heart", "circles", "circles-dark"]
                          return {
                            topTitle: p.judul.toUpperCase(),
                            topSubtitle: "",
                            bottomTitle: p.judul,
                            bottomDescription:
                              p.tentang_tes ||
                              "Kenali kondisi dirimu dan pahami bagaimana perasaan serta pikiranmu melalui asesmen psikologi terstandar ini.",
                            bgColor: colors[idx % colors.length],
                            titleColor: textColors[idx % textColors.length],
                            btnText: "Ikuti Tes",
                            shape: shapes[idx % shapes.length],
                            href: withBiro ? withBiro(`/psikotes/${p.id}`) : `/psikotes/${p.id}`,
                            bannerUrl: p.banner_url,
                          }
                        })
                      }
                      return []
                    }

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
