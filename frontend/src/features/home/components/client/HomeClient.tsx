'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Plus_Jakarta_Sans } from 'next/font/google'
import { Loader2 } from 'lucide-react'

const heroHeadingFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['700', '800'],
  display: 'swap',
})

/** Memastikan judul default banner terpecah menjadi dua baris: "Mulai dari Diri," lalu "Tumbuh Lebih Baik!". */
function renderHeroTitle(title: string) {
  if (title.trim() === 'Mulai dari Diri, Tumbuh Lebih Baik!') {
    return (
      <>
        Mulai dari Diri,
        <span className="block">Tumbuh Lebih Baik!</span>
      </>
    )
  }
  return title
}

import { PsikologCard } from '@/features/psikolog/components/client/PsikologCard'
import {
  getStoredBanners,
  getActiveBanners,
  type BannerPromoItem,
  type DefaultSlideConfig,
  DEFAULT_HERO_SLIDE,
} from '@/features/profile/types/banner'
import { bannerService } from '@/services/banner.service'
import { useHomeSlider } from '../../hooks/useHomeSlider'
import { usePsikologSlider } from '../../hooks/usePsikologSlider'
import { eventService, EventItemApi } from '@/services/event.service'
import { adminService } from '@/services/admin.service'
import { psikotesService, type PaketPsikotesApiResponse } from '@/services/psikotes.service'
import { psikologService } from '@/services/psikolog.service'
import { mapDbPsikologToUI } from '@/features/psikolog/utils/mapPsikolog'
import { PsikologUI } from '@/types/psikolog' 
import { useTenantContext } from '@/context/TenantContext'
import { biroPublicService } from '@/services/biro.service'
import { tentangKamiService } from '@/services/tentang-kami.service'

export default function HomeClient() {
  const { isBiro, slug, biroProfile, biroPrefix, withBiro } = useTenantContext()

  const [publishedEvents, setPublishedEvents] = useState<EventItemApi[]>([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [publishedPsikotes, setPublishedPsikotes] = useState<PaketPsikotesApiResponse[]>([])
  const [loadingPsikotes, setLoadingPsikotes] = useState(true)
  const [psychologists, setPsychologists] = useState<PsikologUI[]>([])
  const [loadingPsychologists, setLoadingPsychologists] = useState(true)
  const [promoBanners, setPromoBanners] = useState<BannerPromoItem[]>([])
  const [loadingBanners, setLoadingBanners] = useState(true)
  const [heroDefaultSlide, setHeroDefaultSlide] = useState<DefaultSlideConfig>(DEFAULT_HERO_SLIDE)
  const [directorInfo, setDirectorInfo] = useState<{ foto: string; nama: string }>({ foto: "", nama: "" })
  const [adminProfile, setAdminProfile] = useState<{
    alamat: string
    linkMaps: string
    linkMapsEmbed: string
    email: string
    noTelepon: string
  }>({
    alamat: "Jl. Cikutra No.312, Neglasari\nKec. Cibeunying Kaler, Kota Bandung\nJawa Barat 41024",
    linkMaps: "https://maps.app.goo.gl/4VJEM2aoFPAUSC4s7?g_st=iw",
    linkMapsEmbed: "https://www.google.com/maps?q=EMPATHIKA,+Layanan+Konsultasi+Psikologi,+Jl.+Cikutra+No.312,+Neglasari,+Kec.+Cibeunying+Kaler,+Kota+Bandung,+Jawa+Barat+41024&output=embed",
    email: "empathika889@gmail.com",
    noTelepon: "0878-7878-5498",
  })

  useEffect(() => {
    // Ambil paket psikotes yang dipublikasi langsung dari database
    const fetchHomePsikotes = async () => {
      try {
        setLoadingPsikotes(true)
        const res = await psikotesService.getList({ status: 'PUBLISHED' })
        if (res?.data && res.data.length > 0) {
          setPublishedPsikotes(res.data)
        } else {
          setPublishedPsikotes([])
        }
      } catch (err) {
        console.error('Gagal memuat psikotes home:', err)
        setPublishedPsikotes([])
      } finally {
        setLoadingPsikotes(false)
      }
    }
    fetchHomePsikotes()
  }, [])

  useEffect(() => {
    // Ambil event yang berstatus UPCOMING / ONGOING langsung dari backend
    const fetchHomeEvents = async () => {
      try {
        setLoadingEvents(true)
        const res = await eventService.getList({ status: 'UPCOMING', limit: 4 })
        if (res?.data) {
          setPublishedEvents(res.data)
        } else {
          setPublishedEvents([])
        }
      } catch (err) {
        console.error('Gagal memuat event home:', err)
        setPublishedEvents([])
      } finally {
        setLoadingEvents(false)
      }
    }
    fetchHomeEvents()
  }, [])

  useEffect(() => {
    const loadAdminProfile = () => {
      try {
        const saved = localStorage.getItem("empathika_admin_profile")
        if (saved) {
          const parsed = JSON.parse(saved)
          setAdminProfile((prev) => ({
            ...prev,
            alamat: parsed.alamat || prev.alamat,
            linkMaps: parsed.linkMaps || parsed.link_maps || prev.linkMaps,
            linkMapsEmbed: parsed.linkMapsEmbed || parsed.link_maps_embed || prev.linkMapsEmbed,
            email: parsed.email || prev.email,
            noTelepon: parsed.noTelepon || parsed.no_telepon || prev.noTelepon,
          }))
        }
      } catch {}

      adminService
        .getPublicProfile()
        .then((res) => {
          if (res?.data) {
            const d = res.data
            setAdminProfile((prev) => ({
              ...prev,
              alamat: d.alamat || prev.alamat,
              linkMaps: d.link_maps || d.linkMaps || prev.linkMaps,
              linkMapsEmbed: d.link_maps_embed || d.linkMapsEmbed || prev.linkMapsEmbed,
              email: d.email || prev.email,
              noTelepon: d.no_telepon || d.noTelepon || prev.noTelepon,
            }))
          }
        })
        .catch(() => {})
    }

    loadAdminProfile()

    window.addEventListener("storage", loadAdminProfile)
    window.addEventListener("focus", loadAdminProfile)
    window.addEventListener("empathika_admin_profile_updated", loadAdminProfile)

    return () => {
      window.removeEventListener("storage", loadAdminProfile)
      window.removeEventListener("focus", loadAdminProfile)
      window.removeEventListener("empathika_admin_profile_updated", loadAdminProfile)
    }
  }, [])

  useEffect(() => {
    // Ambil data psikolog aktif langsung dari database
    const fetchHomePsychologists = async () => {
      try {
        setLoadingPsychologists(true)

        // 1. Jika dalam konteks biro, ambil psikolog terafiliasi dengan biro tersebut
        if (isBiro && slug) {
          try {
            const res = await biroPublicService.getPsikolog(slug)
            if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
              const mapped = res.data.map(mapDbPsikologToUI)
              setPsychologists(mapped)
              return
            }
          } catch (e) {
            console.warn("Gagal memuat psikolog khusus biro, fallback ke default:", e)
          }
        }

        // 2. Default: Ambil data psikolog platform Empathika murni dari database
        const dbList = await psikologService.getList()
        const mappedFromDb = Array.isArray(dbList) ? dbList.map(mapDbPsikologToUI) : []
        setPsychologists(mappedFromDb)
      } catch (err) {
        console.error('Gagal memuat psikolog home:', err)
        setPsychologists([])
      } finally {
        setLoadingPsychologists(false)
      }
    }

    fetchHomePsychologists()

    window.addEventListener("storage", fetchHomePsychologists)
    window.addEventListener("focus", fetchHomePsychologists)

    return () => {
      window.removeEventListener("storage", fetchHomePsychologists)
      window.removeEventListener("focus", fetchHomePsychologists)
    }
  }, [isBiro, slug])

  useEffect(() => {
    const loadBanners = async () => {
      // Ambil data banner terbaru langsung dari backend publik (fallback localStorage ada di dalam bannerService)
      try {
        const res = await bannerService.getPublic()
        if (res && Array.isArray(res.activeBanners)) {
          setPromoBanners(res.activeBanners)
        }
        if (res && res.defaultSlide) {
          setHeroDefaultSlide(res.defaultSlide)
        }
      } catch (err) {
        console.warn("Gagal memuat banner dari server:", err)
      } finally {
        setLoadingBanners(false)
      }
    }
    loadBanners()

    window.addEventListener("empathika_hero_banners_updated", loadBanners)
    window.addEventListener("storage", loadBanners)
    window.addEventListener("focus", loadBanners)

    return () => {
      window.removeEventListener("empathika_hero_banners_updated", loadBanners)
      window.removeEventListener("storage", loadBanners)
      window.removeEventListener("focus", loadBanners)
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    tentangKamiService
      .getPublic()
      .then((res) => {
        const pendiri = res?.pemimpinSection?.pendiri
        if (isMounted && pendiri?.foto) {
          setDirectorInfo({
            foto: pendiri.foto,
            nama: pendiri.nama || "Direktur Empathika",
          })
        }
      })
      .catch((err) => {
        console.warn("Gagal memuat foto direktur untuk hero default:", err)
      })
    return () => {
      isMounted = false
    }
  }, [])

  const resolvePromoLink = (rawLink?: string) => {
    const trimmed = (rawLink || "").trim()
    if (!trimmed) return biroPrefix ? `${biroPrefix}/konseling` : "/konseling"
    if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed
    const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`
    const mapped = normalized === "/psikotes" ? "/layanan/psikotes" : normalized
    return withBiro(mapped)
  }

  // Slide utama bawaan Empathika yang dikelola oleh admin di DB
  const defaultSlide = {
    id: "default-slide",
    image: "",
    title: heroDefaultSlide.title || "Mulai dari Diri, Tumbuh Lebih Baik!",
    subtitle:
      heroDefaultSlide.subtitle ||
      "Temukan ruang aman untuk memahami diri, berkonsultasi dengan psikolog profesional, dan menjaga kesehatan mentalmu.",
    link: resolvePromoLink(heroDefaultSlide.link || "/konseling"),
    isCustomPromo: false,
  }

  // Format slide promosi aktif yang diinput admin
  const customPromoSlides = promoBanners.map((p) => ({
    id: p.id,
    image: p.gambar,
    title: p.judul,
    subtitle: "Layanan, event & promo eksklusif Empathika",
    link: resolvePromoLink(p.linkTujuan),
    isCustomPromo: true,
  }))

  // Murni data dari database / admin: banner promosi aktif + slide default utama
  const activeSlides = customPromoSlides.length > 0
    ? [...customPromoSlides, defaultSlide]
    : [defaultSlide]

  const hasMultipleSlides = activeSlides.length > 1

  const {
    currentSlide,
    setCurrentSlide,
    setIsHovered,
    nextSlide,
    prevSlide,
  } = useHomeSlider(activeSlides.length);

  const {
    activePsyIndex,
    nextPsy,
    prevPsy,
    scrollPsyTo,
    handlePsyScroll,
  } = usePsikologSlider(psychologists.length);


  const isCurrentWhiteDefault =
    activeSlides[currentSlide]?.id === "default-slide" && !activeSlides[currentSlide]?.image

  return (
    // Menghapus padding atas agar hero section menempel ke atas halaman dan berada di bawah navbar transparent
    <div className="w-full font-sans bg-[#f8f9fa] pb-16 lg:pb-24">

      {/* ======================================= */}
      {/* FULL WIDTH HERO CAROUSEL TEXT OVERLAY */}
      {/* ======================================= */}
      <section
        className={`relative w-full overflow-hidden transition-all duration-700 ${
          loadingBanners || isCurrentWhiteDefault
            ? "h-[540px] sm:h-[580px] md:h-[525px] lg:h-[610px] bg-white"
            : "h-[380px] sm:h-[440px] md:h-[525px] lg:h-[610px] bg-gray-900"
        }`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {loadingBanners ? (
          <div className="w-full h-full bg-white flex items-center justify-center">
            <div className="w-full max-w-6xl mx-auto px-6 sm:px-10 md:px-14 lg:px-16 pt-14 lg:pt-16">
              <div className="max-w-xl space-y-4 animate-pulse">
                <div className="h-10 sm:h-12 w-4/5 rounded-2xl bg-purple-100/70" />
                <div className="h-10 sm:h-12 w-3/5 rounded-2xl bg-purple-100/60" />
                <div className="h-4 w-full rounded-lg bg-gray-100 mt-4" />
                <div className="h-4 w-5/6 rounded-lg bg-gray-100" />
                <div className="h-11 w-40 rounded-full bg-amber-100/80 mt-6" />
              </div>
            </div>
          </div>
        ) : (
        <>
        {activeSlides.map((slide, idx) => {
          const isWhiteDefault = !slide.isCustomPromo && !slide.image
          return (
          <div
            key={slide.id}
            className={`absolute inset-0 w-full h-full transition-opacity duration-1000 ease-in-out ${idx === currentSlide ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
          >
            {/* Background Image / Putih Bersih untuk Default Slide */}
            <div className="absolute inset-0 w-full h-full">
              {slide.image ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={slide.image}
                  alt={slide.title}
                  className="w-full h-full object-cover object-center pointer-events-none select-none"
                />
              ) : (
                <div className="w-full h-full bg-white">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_60%,rgba(86,18,105,0.06),transparent_55%)]" />
                </div>
              )}
            </div>

            {/* Konten Hero: Terpusat Rapi di Tengah (Mobile/Split: Foto Atas + Teks Tengah; Desktop: Kiri Teks + Kanan Foto) */}
            <div
              className={`relative z-20 w-full h-full max-w-6xl mx-auto px-6 sm:px-10 md:px-14 lg:px-16 flex flex-col-reverse md:flex-row items-center md:justify-between gap-4 sm:gap-6 md:gap-8 lg:gap-12 pt-16 md:pt-14 md:pb-0 lg:pt-16 ${
                isWhiteDefault ? "justify-center pb-6" : "justify-start pb-28"
              }`}
            >
              <div
                className={`flex flex-col justify-center min-w-0 w-full md:w-auto md:flex-1 max-w-xl ${
                  isWhiteDefault ? "items-center text-center md:items-start md:text-left" : "items-center text-center md:items-start md:text-left"
                }`}
              >
                {slide.isCustomPromo && !slide.title ? (
                  /* Invisible placeholder agar posisi tombol sejajar persis dengan tombol di banner default (desktop) */
                  <div className="hidden md:block invisible select-none pointer-events-none" aria-hidden="true">
                    <h1
                      style={{ lineHeight: 1.36 }}
                      className={`${heroHeadingFont.className} text-2xl sm:text-3xl md:text-4xl lg:text-[2.65rem] xl:text-[2.85rem] font-extrabold tracking-tight mb-4 lg:mb-5 max-w-2xl`}
                    >
                      {renderHeroTitle(heroDefaultSlide.title || "Mulai dari Diri, Tumbuh Lebih Baik!")}
                    </h1>
                    <p className="text-sm sm:text-base md:text-[17px] lg:text-lg mb-6 lg:mb-7 max-w-xl font-light leading-relaxed">
                      {heroDefaultSlide.subtitle || "Temukan ruang aman untuk memahami diri, berkonsultasi dengan psikolog profesional, dan menjaga kesehatan mentalmu."}
                    </p>
                  </div>
                ) : (
                  slide.title && (
                    <>
                      <h1
                        style={{ lineHeight: 1.36 }}
                        className={`${heroHeadingFont.className} text-2xl sm:text-3xl md:text-4xl lg:text-[2.65rem] xl:text-[2.85rem] font-extrabold tracking-tight mb-4 lg:mb-5 max-w-2xl ${
                          isWhiteDefault
                            ? "text-[#2a0835]"
                            : "text-white drop-shadow-md"
                        }`}
                      >
                        {renderHeroTitle(slide.title)}
                      </h1>
                      <p
                        className={`text-sm sm:text-base md:text-[17px] lg:text-lg mb-6 lg:mb-7 max-w-xl font-light leading-relaxed ${
                          isWhiteDefault
                            ? "text-gray-600"
                            : "text-white/90 drop-shadow-sm"
                        }`}
                      >
                        {slide.subtitle}
                      </p>
                    </>
                  )
                )}

                {/* Tombol Aksi */}
                <div className="flex flex-wrap items-center gap-3 lg:gap-4 mt-2 sm:mt-4">
                  {/^(https?:\/\/|mailto:|tel:)/i.test(slide.link) ? (
                    <a
                      href={slide.link}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-bold text-sm md:text-base py-3 px-8 rounded-full shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      {slide.isCustomPromo ? "Lihat Selengkapnya" : "Booking Sesi"}
                    </a>
                  ) : (
                    <Link
                      href={slide.link}
                      className="bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-bold text-sm md:text-base py-3 px-8 rounded-full shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      {slide.isCustomPromo ? "Lihat Selengkapnya" : "Booking Sesi"}
                    </Link>
                  )}
                </div>
              </div>

              {isWhiteDefault && directorInfo.foto && (
                <div className="flex items-center justify-center self-center shrink-0 md:h-full pb-0 md:pb-6 lg:pb-10 relative">
                  {/* Backdrop Organic Blob Ungu Muda Polos + Kontur Minimalis */}
                  <div className="relative flex items-end justify-center w-[220px] h-[210px] sm:w-[260px] sm:h-[250px] md:w-[390px] md:h-[380px] lg:w-[490px] lg:h-[475px] xl:w-[540px] xl:h-[520px]">
                    <svg
                      viewBox="0 0 440 420"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-full h-full pointer-events-none select-none"
                      aria-hidden="true"
                    >
                      <defs>
                        {/* Clip memakai kurva bawah blob yang persis sama agar potongan bawah foto menyatu mulus */}
                        <clipPath id="directorPortraitClip">
                          <path d="M 0 0 H 440 V 260 H 412 C 392 352, 294 412, 168 386 C 42 360, -2 282, 38 200 H 0 Z" />
                        </clipPath>
                      </defs>

                      {/* Garis Kontur Tipis Elegan Mengikuti Lengkung Blob */}
                      <path
                        d="M 336 34 C 418 52, 442 158, 424 256 C 406 342, 320 406, 202 396"
                        stroke="#561269"
                        strokeOpacity="0.16"
                        strokeWidth="1.25"
                        strokeLinecap="round"
                      />

                      {/* Organic Blob Utama: Satu Warna Ungu Muda Polos (Diperbesar) */}
                      <path
                        d="M 328 48 C 408 64, 432 168, 412 260 C 392 352, 294 412, 168 386 C 42 360, -2 282, 38 200 C 78 118, 248 32, 328 48 Z"
                        fill="#efe5f3"
                      />

                      {/* Aksen Micro-Grid Titik Halus (Minimalis & Profesional) */}
                      <g fill="#561269" fillOpacity="0.18">
                        <circle cx="18" cy="126" r="1.75" />
                        <circle cx="32" cy="126" r="1.75" />
                        <circle cx="46" cy="126" r="1.75" />
                        <circle cx="18" cy="140" r="1.75" />
                        <circle cx="32" cy="140" r="1.75" />
                        <circle cx="46" cy="140" r="1.75" />
                        <circle cx="18" cy="154" r="1.75" />
                        <circle cx="32" cy="154" r="1.75" />
                        <circle cx="46" cy="154" r="1.75" />
                      </g>

                      {/* Aksen Tambahan Halus: Lengkung Kiri Bawah, Micro-Grid Kanan Bawah & Lingkaran Tipis */}
                      <path
                        d="M 20 278 C 8 320, 40 370, 96 386"
                        stroke="#561269"
                        strokeOpacity="0.14"
                        strokeWidth="1.25"
                        strokeLinecap="round"
                      />
                      <g fill="#561269" fillOpacity="0.16">
                        <circle cx="394" cy="348" r="1.75" />
                        <circle cx="408" cy="348" r="1.75" />
                        <circle cx="422" cy="348" r="1.75" />
                        <circle cx="394" cy="362" r="1.75" />
                        <circle cx="408" cy="362" r="1.75" />
                        <circle cx="422" cy="362" r="1.75" />
                      </g>
                      <circle cx="396" cy="46" r="5" stroke="#EAB308" strokeOpacity="0.45" strokeWidth="1.25" />
                      <circle cx="412" cy="60" r="2.5" fill="#561269" fillOpacity="0.22" />
                      <circle cx="44" cy="376" r="4" stroke="#561269" strokeOpacity="0.22" strokeWidth="1.25" />

                      {/* Foto Direktur Diperbesar & Ter-clip Mulus di Bawah Blob */}
                      <image
                        href={directorInfo.foto}
                        x="34"
                        y="6"
                        width="372"
                        height="398"
                        preserveAspectRatio="xMidYMax meet"
                        clipPath="url(#directorPortraitClip)"
                      />
                    </svg>
                  </div>
                </div>
              )}
            </div>
          </div>
          )
        })}

          {/* Navigation Arrows di Kiri dan Kanan (Hanya tampil jika ada lebih dari 1 slide) */}
          {hasMultipleSlides && (
            <>
              <button
                onClick={prevSlide}
                className={`absolute left-2 md:left-6 top-1/2 -translate-y-1/2 z-30 transition-colors p-2 cursor-pointer ${
                  isCurrentWhiteDefault
                    ? "text-gray-400 hover:text-gray-800"
                    : "text-white/50 hover:text-white"
                }`}
                aria-label="Previous slide"
              >
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              <button
                onClick={nextSlide}
                className={`absolute right-2 md:right-6 top-1/2 -translate-y-1/2 z-30 transition-colors p-2 cursor-pointer ${
                  isCurrentWhiteDefault
                    ? "text-gray-400 hover:text-gray-800"
                    : "text-white/50 hover:text-white"
                }`}
                aria-label="Next slide"
              >
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </button>
            </>
          )}

          {/* Dots Indicator Garis (Bottom Center) - Hanya tampil jika ada lebih dari 1 slide */}
          {hasMultipleSlides && (
            <div className="absolute bottom-20 lg:bottom-24 left-1/2 transform -translate-x-1/2 z-30 flex space-x-2">
              {activeSlides.map((_, idx) => (
                <button
                  key={idx}
                  className={`transition-all duration-300 rounded-full h-1.5 ${
                    idx === currentSlide
                      ? isCurrentWhiteDefault
                        ? "w-8 bg-[#561269]"
                        : "w-8 bg-white"
                      : isCurrentWhiteDefault
                      ? "w-4 bg-gray-300 hover:bg-gray-400"
                      : "w-4 bg-white/40 hover:bg-white/80"
                  }`}
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          )}
        </>
        )}
        </section>

      {/* ======================================= */}
      {/* OVERLAPPING STATS SECTION */}
      {/* ======================================= */}
      <div className="relative z-40 max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 -mt-10 lg:-mt-12">
        <div className="bg-gradient-to-b from-[#e5e7eb] to-[#f3f4f6] rounded-[2rem] shadow-xl py-6 lg:py-8 px-6 md:px-10 flex flex-col md:flex-row justify-between items-center gap-4 lg:gap-6 text-center">
          
          <div className="flex-1 w-full flex flex-col items-center justify-start self-stretch">
            <h3 className="text-2xl lg:text-4xl font-bold text-[#d97706] mb-1.5 lg:mb-2 leading-none flex items-center justify-center min-h-[32px] lg:min-h-[42px]">
              1.000+
            </h3>
            <p className="text-gray-600 text-[12px] md:text-[13px] font-medium px-2 leading-snug max-w-[220px]">
              Sesi konseling & asesmen terlaksana
            </p>
          </div>

          {/* Garis pemisah samar */}
          <div className="hidden md:block w-px h-12 bg-gray-300/80 shrink-0 self-center" />
          <div className="md:hidden w-28 h-px bg-gray-300/70 my-1" />
          
          <div className="flex-1 w-full flex flex-col items-center justify-start self-stretch">
            <h3 className="text-2xl lg:text-4xl font-bold text-[#d97706] mb-1.5 lg:mb-2 leading-none flex items-center justify-center min-h-[32px] lg:min-h-[42px]">
              {psychologists.length > 0 ? `${psychologists.length}+` : "10+"}
            </h3>
            <p className="text-gray-600 text-[12px] md:text-[13px] font-medium px-2 leading-snug max-w-[220px]">
              Psikolog & konselor berlisensi
            </p>
          </div>

          {/* Garis pemisah samar */}
          <div className="hidden md:block w-px h-12 bg-gray-300/80 shrink-0 self-center" />
          <div className="md:hidden w-28 h-px bg-gray-300/70 my-1" />
          
          <div className="flex-1 w-full flex flex-col items-center justify-start self-stretch">
            <h3 className="text-2xl lg:text-4xl font-bold text-[#d97706] mb-1.5 lg:mb-2 leading-none flex items-center justify-center min-h-[32px] lg:min-h-[42px]">
              100%
            </h3>
            <p className="text-gray-600 text-[12px] md:text-[13px] font-medium px-2 leading-snug max-w-[220px]">
              Kerahasiaan & privasi data terjamin
            </p>
          </div>

        </div>
      </div>

      {/* ======================================= */}
      {/* UPCOMING EVENTS SECTION */}
      {/* ======================================= */}
      <section id="event" className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 mt-24 lg:mt-32 scroll-mt-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#561269] mb-3">Yuk, Ikuti Event Kami</h2>
            <p className="text-gray-600 text-base max-w-2xl">
              Jangan lewatkan berbagai webinar dan kelas interaktif bersama psikolog ahli untuk mendukung kesehatan mentalmu.
            </p>
          </div>
          <Link href={withBiro("/event") as any} className="text-[#561269] font-semibold flex items-center hover:text-[#763E8B] transition-colors whitespace-nowrap">
            Lihat Semua Event
            <svg className="w-5 h-5 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
          </Link>
        </div>

        {/* Jika ada event aktif dipublikasi */}
        {publishedEvents.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
            {publishedEvents.map((ev) => {
              // Format tanggal
              let tanggalTeks = ev.tanggal
              try {
                const d = new Date(ev.tanggal)
                if (!isNaN(d.getTime())) {
                  tanggalTeks = d.toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                }
              } catch {}

              // Format jam (mulai - selesai)
              let jamTeks = "09:00"
              try {
                const t = new Date(ev.jam_mulai)
                if (!isNaN(t.getTime())) {
                  const hh = String(t.getUTCHours()).padStart(2, "0")
                  const mm = String(t.getUTCMinutes()).padStart(2, "0")
                  const durasi = ev.durasi_menit || 120
                  const totalMins = t.getUTCHours() * 60 + t.getUTCMinutes() + durasi
                  const endH = String(Math.floor(totalMins / 60) % 24).padStart(2, "0")
                  const endM = String(totalMins % 60).padStart(2, "0")
                  jamTeks = `${hh}:${mm} - ${endH}:${endM}`
                } else if (typeof ev.jam_mulai === "string") {
                  jamTeks = ev.jam_mulai.slice(0, 5)
                }
              } catch {}

              const hargaNum = typeof ev.harga === "string" ? parseFloat(ev.harga) : ev.harga
              const hargaCoretNum = ev.harga_coret ? (typeof ev.harga_coret === "string" ? parseFloat(ev.harga_coret) : ev.harga_coret) : 0
              const hargaTeks = hargaNum > 0 ? `Rp ${hargaNum.toLocaleString("id-ID")}` : "Gratis"
              const hargaCoretTeks = hargaCoretNum > 0 ? `Rp ${hargaCoretNum.toLocaleString("id-ID")}` : null
              const diskonPersen =
                hargaCoretNum > hargaNum && hargaCoretNum > 0
                  ? Math.round(((hargaCoretNum - hargaNum) / hargaCoretNum) * 100)
                  : 0

              const isOnline = ev.tipe_event !== "OFFLINE"
              const hasBundling = Boolean(ev.harga_bundling && Number(ev.harga_bundling) > 0)
              const hargaBundlingNum = hasBundling ? Number(ev.harga_bundling) : 0
              const kuotaBundling = ev.kuota_tiket_bundling || 2
              const namaBundling = ev.nama_bundling || `Paket ${kuotaBundling} Tiket`

              const bundlingParams = hasBundling
                ? `&hargaBundling=${encodeURIComponent(String(hargaBundlingNum))}&kuotaBundling=${encodeURIComponent(String(kuotaBundling))}&namaBundling=${encodeURIComponent(namaBundling)}`
                : ""

              const biroParam = slug ? `&biro=${encodeURIComponent(slug)}` : ""

              return (
                <div
                  key={ev.id}
                  className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col sm:flex-row group"
                >
                  <div className="relative h-56 sm:h-auto sm:w-2/5 shrink-0 overflow-hidden bg-gray-100">
                    {ev.banner_url ? (
                      <Image
                        unoptimized
                        src={ev.banner_url}
                        alt={ev.judul}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                    ) : (
                      <div className="w-full h-full min-h-[14rem] bg-gradient-to-br from-[#450a54] via-[#561269] to-[#250630] flex items-center justify-center p-4">
                        <span className="text-white/70 text-xs font-bold uppercase tracking-wider">{ev.jenis_event}</span>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex flex-col gap-0.5 items-start">
                      <span className="text-[11px] font-bold text-white drop-shadow uppercase tracking-wider">
                        {ev.jenis_event}
                      </span>
                      <span className={`text-[10px] font-semibold drop-shadow ${isOnline ? "text-blue-200" : "text-emerald-200"}`}>
                        {isOnline ? "Online" : "Offline"}
                      </span>
                      {hasBundling && (
                        <span className="text-[10px] font-semibold text-amber-200 drop-shadow">
                          Tersedia {namaBundling}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-5 md:p-6 flex flex-col flex-1">
                    <h3 className="font-bold text-lg md:text-xl text-gray-900 mb-2 line-clamp-2 leading-tight">
                      {ev.judul}
                    </h3>

                    <div className="space-y-1.5 mb-5">
                      <div className="flex items-center text-sm text-gray-500">
                        <svg className="w-4 h-4 mr-2 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                        </svg>
                        {tanggalTeks}
                      </div>
                      <div className="flex items-center text-sm text-gray-500">
                        <svg className="w-4 h-4 mr-2 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        {jamTeks}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 mb-5">
                      <div className="w-8 h-8 rounded-full bg-purple-100 text-[#561269] flex items-center justify-center font-bold text-xs shrink-0">
                        {ev.nama_pembicara.charAt(0)}
                      </div>
                      <div className="text-sm">
                        <p className="font-bold text-gray-900">{ev.nama_pembicara}</p>
                        <p className="text-xs text-gray-500">Narasumber / Pembicara</p>
                      </div>
                    </div>

                    <div className="mt-auto pt-4 border-t border-gray-100 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider mb-0.5">Harga Tiket</p>
                        {hasBundling ? (
                          <div>
                            <p className="text-base sm:text-lg font-black text-[#561269] leading-tight">
                              Mulai dari {hargaTeks}
                            </p>
                            <div className="inline-flex items-center gap-1.5 mt-1 bg-amber-50 text-amber-900 border border-amber-200/80 px-2 py-0.5 rounded-lg text-[10px] font-bold">
                              <span>Tersedia {namaBundling} (Rp {hargaBundlingNum.toLocaleString("id-ID")})</span>
                            </div>
                          </div>
                        ) : hargaCoretTeks && hargaCoretNum > hargaNum ? (
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-gray-400 line-through font-medium">
                                {hargaCoretTeks}
                              </span>
                              {diskonPersen > 0 && (
                                <span className="text-[10px] font-extrabold text-red-600 bg-red-50 px-1.5 py-0.5 rounded-full border border-red-100">
                                  Hemat {diskonPersen}%
                                </span>
                              )}
                            </div>
                            <p className="text-lg font-black text-[#561269] leading-tight">
                              {hargaTeks}
                            </p>
                          </div>
                        ) : (
                          <p className="text-lg font-black text-[#561269]">{hargaTeks}</p>
                        )}
                      </div>
                      <Link
                        href={biroPrefix
                          ? `${biroPrefix}/event/checkout?eventId=${encodeURIComponent(ev.id)}&judul=${encodeURIComponent(ev.judul)}&deskripsi=${encodeURIComponent(ev.deskripsi || "")}&pembicara=${encodeURIComponent(ev.nama_pembicara)}&kategori=${encodeURIComponent(ev.jenis_event)}&harga=${encodeURIComponent(hargaTeks)}&lokasi=${encodeURIComponent(ev.lokasi || (isOnline ? "Google Meet (Online)" : "Offline"))}&tanggal=${encodeURIComponent(tanggalTeks)}&waktu=${encodeURIComponent(jamTeks)}&tipe=${encodeURIComponent(isOnline ? "Online" : "Offline")}${ev.link_meet ? `&linkMeet=${encodeURIComponent(ev.link_meet)}` : ""}${ev.link_wa ? `&linkWa=${encodeURIComponent(ev.link_wa)}` : ""}${ev.banner_url ? `&bannerUrl=${encodeURIComponent(ev.banner_url)}` : ""}${bundlingParams}${biroParam}`
                          : `/event/checkout?eventId=${encodeURIComponent(ev.id)}&judul=${encodeURIComponent(ev.judul)}&deskripsi=${encodeURIComponent(ev.deskripsi || "")}&pembicara=${encodeURIComponent(ev.nama_pembicara)}&kategori=${encodeURIComponent(ev.jenis_event)}&harga=${encodeURIComponent(hargaTeks)}&lokasi=${encodeURIComponent(ev.lokasi || (isOnline ? "Google Meet (Online)" : "Offline"))}&tanggal=${encodeURIComponent(tanggalTeks)}&waktu=${encodeURIComponent(jamTeks)}&tipe=${encodeURIComponent(isOnline ? "Online" : "Offline")}${ev.link_meet ? `&linkMeet=${encodeURIComponent(ev.link_meet)}` : ""}${ev.link_wa ? `&linkWa=${encodeURIComponent(ev.link_wa)}` : ""}${ev.banner_url ? `&bannerUrl=${encodeURIComponent(ev.banner_url)}` : ""}${bundlingParams}${biroParam}`}
                        className="bg-[#EAB308] hover:bg-yellow-500 text-black text-sm font-bold py-2.5 px-6 rounded-2xl transition-colors shrink-0 shadow-sm"
                      >
                        Daftar
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          /* Empty State: Belum ada event yang dipublikasi */
          <div className="w-full bg-white rounded-[2.5rem] border border-purple-100/80 p-8 sm:p-14 text-center shadow-sm flex flex-col items-center justify-center max-w-2xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-purple-50 text-[#561269] flex items-center justify-center mb-4">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
              </svg>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
              Belum Ada Event yang Sedang Berlangsung
            </h3>
            <p className="text-gray-500 text-sm sm:text-base mb-6 leading-relaxed">
              Saat ini belum ada event atau workshop yang dibuka untuk pendaftaran. Nantikan informasi kegiatan terbaru dari kami!
            </p>
            <Link
              href={withBiro("/event?tab=past") as any}
              className="inline-flex items-center gap-2 bg-[#EAB308] hover:bg-yellow-500 text-black font-extrabold text-sm py-2.5 px-6 rounded-full shadow-md shadow-yellow-200/60 transition-all cursor-pointer active:scale-95"
            >
              Lihat Riwayat &amp; Dokumentasi Kegiatan
            </Link>
          </div>
        )}
      </section>

      {/* ======================================= */}
      {/* OUR SERVICES SECTION */}
      {/* ======================================= */}
      <section id="layanan" className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 mt-24 lg:mt-32 pb-24 lg:pb-32 scroll-mt-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#561269] mb-3">Jelajahi Layanan Kami</h2>
            <p className="text-gray-600 text-base max-w-2xl">
              Pilih layanan psikologi dan konseling yang paling sesuai dengan kebutuhanmu saat ini. Kami siap mendengar dan membantu.
            </p>
          </div>
          <Link href={biroPrefix ? `${biroPrefix}/layanan` : "/layanan"} className="text-[#561269] font-semibold flex items-center hover:text-[#763E8B] transition-colors whitespace-nowrap">
            Lihat Semua Layanan
            <svg className="w-5 h-5 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
          </Link>
        </div>

        {/* Services Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          
          {/* Service Card 1: Konsultasi */}
          <div className="bg-white rounded-3xl p-8 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col group relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity transform group-hover:scale-110 duration-500">
              <svg className="w-24 h-24 text-[#561269]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"></path></svg>
            </div>
            <div className="w-14 h-14 bg-[#561269]/10 rounded-2xl flex items-center justify-center mb-6 text-[#561269] group-hover:bg-[#561269] group-hover:text-white transition-colors duration-300">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
            </div>
            <h3 className="font-bold text-2xl text-gray-900 mb-3 relative z-10">Konsultasi</h3>
            <p className="text-gray-500 text-sm mb-6 flex-1 relative z-10 leading-relaxed">
              Dapatkan ruang aman untuk bercerita dan mencari solusi bersama tenaga ahli. Kami menyediakan konseling individu maupun kelompok sesuai dengan kebutuhan psikologis Anda.
            </p>
            <Link href={biroPrefix ? `${biroPrefix}/layanan?category=02` : "/layanan?category=02"} className="text-[#d97706] font-semibold flex items-center group-hover:translate-x-2 transition-transform duration-300 relative z-10">
              Lihat Detail
              <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3"></path></svg>
            </Link>
          </div>

          {/* Service Card 2: Asesmen */}
          <div className="bg-white rounded-3xl p-8 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col group relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity transform group-hover:scale-110 duration-500">
              <svg className="w-24 h-24 text-[#d97706]" fill="currentColor" viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"></path></svg>
            </div>
            <div className="w-14 h-14 bg-orange-50 rounded-2xl flex items-center justify-center mb-6 text-[#d97706] group-hover:bg-[#d97706] group-hover:text-white transition-colors duration-300">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            </div>
            <h3 className="font-bold text-2xl text-gray-900 mb-3 relative z-10">Asesmen</h3>
            <p className="text-gray-500 text-sm mb-6 flex-1 relative z-10 leading-relaxed">
              Pemetaan kondisi psikologis secara komprehensif, mulai dari minat bakat, kepribadian, hingga evaluasi kesiapan kerja menggunakan alat ukur yang valid dan terpercaya.
            </p>
            <Link href={biroPrefix ? `${biroPrefix}/layanan?category=05` : "/layanan?category=05"} className="text-[#561269] font-semibold flex items-center group-hover:translate-x-2 transition-transform duration-300 relative z-10">
              Lihat Detail
              <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3"></path></svg>
            </Link>
          </div>

          {/* Service Card 3: Blog */}
          <div className="bg-white rounded-3xl p-8 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col group relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity transform group-hover:scale-110 duration-500">
              <svg className="w-24 h-24 text-[#561269]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"></path></svg>
            </div>
            <div className="w-14 h-14 bg-[#561269]/10 rounded-2xl flex items-center justify-center mb-6 text-[#561269] group-hover:bg-[#561269] group-hover:text-white transition-colors duration-300">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
            </div>
            <h3 className="font-bold text-2xl text-gray-900 mb-3 relative z-10">Blog</h3>
            <p className="text-gray-500 text-sm mb-6 flex-1 relative z-10 leading-relaxed">
              Temukan cerita, artikel edukatif seputar kesehatan mental, tips psikologis, dan wawasan baru dari para profesional untuk mendampingi keseharianmu.
            </p>
            <Link href={biroPrefix ? `${biroPrefix}/blog` : "/blog"} className="text-[#d97706] font-semibold flex items-center group-hover:translate-x-2 transition-transform duration-300 relative z-10">
              Lihat Detail
              <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3"></path></svg>
            </Link>
          </div>

        </div>
      </section>

      {/* ======================================= */}
      {/* PSYCHOLOGISTS / PROFESSIONALS SECTION */}
      {/* ======================================= */}
      <section id="psikolog" className="w-full bg-[#f4f2ee] pt-8 lg:pt-12 pb-12 lg:pb-16 relative overflow-hidden scroll-mt-28">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 text-center mb-4 md:mb-6">
          
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-[#561269] mb-2 tracking-tight">Kenali Psikolog Kami</h2>
          <p className="text-gray-500 text-base max-w-2xl mx-auto font-medium">
            Temukan psikolog yang siap mendengarkan, memahami,<br className="hidden md:block" /> dan mendampingi perjalananmu.
          </p>
          
        </div>

        {/* Horizontal Scroll / Slider Container */}
        <div 
          id="psy-scroll-container"
          onScroll={handlePsyScroll}
          className="flex overflow-x-auto -space-x-1 md:-space-x-3 pb-4 pt-4 snap-x snap-mandatory scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none'] items-center"
        >
          {/* Spacer untuk memastikan card pertama dan terakhir bisa berada di tengah */}
          <div className="shrink-0 w-[calc(50%-120px)] md:w-[calc(50%-140px)]" aria-hidden="true"></div>
          
          {psychologists.map((psy, idx) => {
            const offset = Math.abs(idx - activePsyIndex);
            const isActive = offset === 0;
            const isLeft = idx < activePsyIndex;
            
            // Layout math for coverflow-like design
            let scale = 1;
            let filter = 'none';
            let opacity = 1;
            let zIndex = 30;
            
            if (offset === 1) {
              scale = 0.85;
              filter = 'none';
              opacity = 0.9;
              zIndex = 20;
            } else if (offset === 2) {
              scale = 0.75;
              filter = 'none';
              opacity = 0.7;
              zIndex = 10;
            } else if (offset > 2) {
              scale = 0.65;
              filter = 'none';
              opacity = 0.4;
              zIndex = 0;
            }

            return (
              <div 
                key={psy.id}
                className="psy-card snap-center shrink-0 w-[240px] md:w-[280px] transition-all duration-[800ms] ease-[cubic-bezier(0.25,1,0.5,1)]"
                style={{ 
                  transform: `scale(${scale})`,
                  zIndex,
                  opacity,
                  filter,
                  transformOrigin: 'center center'
                }}
                onClick={() => scrollPsyTo(idx)}
              >
                <PsikologCard psikolog={psy} showJadwal={false} />
              </div>
            );
          })}
          
          {/* Spacer penutup */}
          <div className="shrink-0 w-[calc(50%-120px)] md:w-[calc(50%-140px)]" aria-hidden="true"></div>
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center justify-center gap-6 mt-1">
          <button 
            onClick={prevPsy}
            disabled={activePsyIndex === 0}
            className="w-12 h-12 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:bg-white hover:text-[#1c352d] transition-colors disabled:opacity-30 disabled:hover:bg-transparent shadow-sm"
          >
            <svg className="w-5 h-5 pr-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
          </button>
          
          {/* Pagination Dots */}
          <div className="flex items-center gap-2">
            {psychologists.map((_, idx) => (
              <button 
                key={idx}
                onClick={() => scrollPsyTo(idx)}
                className={`rounded-full transition-all duration-500 ${
                  idx === activePsyIndex ? 'bg-[#1c352d] w-3 h-3' : 'bg-gray-300 hover:bg-gray-400 w-2 h-2'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>

          <button 
            onClick={nextPsy}
            disabled={activePsyIndex === psychologists.length - 1}
            className="w-12 h-12 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:bg-white hover:text-[#1c352d] transition-colors disabled:opacity-30 disabled:hover:bg-transparent shadow-sm"
          >
            <svg className="w-5 h-5 pl-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
          </button>
        </div>
      </section>

      {/* ======================================= */}
      {/* PSIKOTES SECTION */}
      {/* ======================================= */}
      <section id="psikotes" className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 scroll-mt-28">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 lg:mb-12 gap-4 sm:gap-6">
          <h2 className="text-2xl md:text-3xl font-semibold text-[#561269] tracking-tight">
            Kenali Dirimu dengan Psikotes <span className="font-bold">{isBiro && biroProfile?.nama_biro ? biroProfile.nama_biro : "Empathika"}</span>
          </h2>
          <Link href={biroPrefix ? `${biroPrefix}/layanan?category=02` : "/layanan?category=02"} className="text-[#561269] font-semibold flex items-center hover:text-[#763E8B] transition-colors whitespace-nowrap">
            Lihat Semua Psikotes
            <svg className="w-5 h-5 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
          </Link>
        </div>

        {loadingPsikotes ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="w-8 h-8 text-[#561269] animate-spin" />
            <p className="text-sm text-gray-500 font-medium">Memuat daftar psikotes...</p>
          </div>
        ) : publishedPsikotes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {publishedPsikotes.map((item) => {
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-xl transition-all duration-300 group flex flex-col"
                >
                  {/* Banner 16:9 Presisi Sesuai Ukuran Asli Gambar (1376x768) */}
                  <div className="w-full aspect-[16/9] overflow-hidden relative bg-gray-100">
                    {item.banner_url ? (
                      <Image
                        src={item.banner_url}
                        alt={item.judul}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#450a54] via-[#561269] to-[#250630] flex items-center justify-center p-4">
                        <span className="text-white/80 text-xs font-bold text-center">{item.judul}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex flex-col flex-1">
                    <h3 className="font-bold text-base sm:text-lg text-gray-900 mb-2 leading-snug line-clamp-2">
                      {item.judul}
                    </h3>
                    <p className="text-gray-500 text-xs sm:text-sm leading-relaxed mb-5 line-clamp-2">
                      {item.tentang_tes || "Kenali kondisi dirimu dan pahami bagaimana perasaan serta pikiranmu melalui asesmen psikologi terstandar ini."}
                    </p>

                    <div className="mt-auto">
                      <Link
                        href={biroPrefix ? `${biroPrefix}/psikotes/${item.id}` : `/psikotes/${item.id}`}
                        className="w-full flex items-center justify-center py-2.5 rounded-full bg-[#EAB308] text-black font-bold text-xs sm:text-sm hover:bg-yellow-500 transition-colors shadow-sm"
                      >
                        Ikuti Tes
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          /* Empty State: Belum ada paket psikotes */
          <div className="w-full bg-gradient-to-br from-white via-purple-50/30 to-purple-100/20 rounded-[2.5rem] border border-purple-100/80 p-8 sm:p-12 text-center shadow-sm flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-2xl bg-purple-100/80 text-[#561269] flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
              Belum Ada Paket Psikotes yang Tersedia
            </h3>
            <p className="text-gray-500 text-sm sm:text-base max-w-xl mb-6 leading-relaxed">
              Instrumen tes psikologi sedang dalam persiapan atau pembaruan. Silakan kunjungi halaman layanan kami untuk informasi paket asesmen psikologis lainnya.
            </p>
            <Link
              href={biroPrefix ? `${biroPrefix}/layanan?category=02` : "/layanan?category=02"}
              className="inline-flex items-center gap-2 bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-bold text-sm sm:text-base py-3 px-8 rounded-full shadow-sm hover:shadow-md transition-all active:scale-95"
            >
              <span>Pelajari Layanan Psikotes {isBiro && biroProfile?.nama_biro ? biroProfile.nama_biro : "Empathika"}</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </div>
        )}
      </section>

      {/* ======================================= */}
      {/* MAPS / LOCATION SECTION */}
      {/* ======================================= */}
      <section id="tentang-kami" className="w-full bg-[#f8f7f5] py-20 lg:py-28 border-t border-gray-200 scroll-mt-28">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#561269] mb-4 tracking-tight">Kunjungi Kami</h2>
            <p className="text-gray-500 text-base md:text-lg max-w-2xl mx-auto">
              Layanan tatap muka tersedia di klinik utama kami. Mari bertemu dan berdiskusi secara langsung.
            </p>
          </div>
          
          <div className="bg-white p-4 md:p-6 rounded-3xl shadow-lg border border-gray-100 flex flex-col lg:flex-row gap-8">
            <div className="w-full lg:w-2/3 h-[300px] md:h-[400px] rounded-2xl overflow-hidden bg-gray-200">
              <iframe 
                src={adminProfile.linkMapsEmbed || `https://www.google.com/maps?q=${encodeURIComponent(adminProfile.alamat || "EMPATHIKA, Layanan Konsultasi Psikologi, Jl. Cikutra No.312, Neglasari, Kec. Cibeunying Kaler, Kota Bandung, Jawa Barat 41024")}&output=embed`} 
                width="100%" 
                height="100%" 
                style={{ border: 0 }} 
                allowFullScreen={true} 
                loading="lazy" 
                referrerPolicy="no-referrer-when-downgrade">
              </iframe>
            </div>
            
            <div className="w-full lg:w-1/3 flex flex-col justify-center">
              <h3 className="font-bold text-2xl text-gray-900 mb-4">Klinik Empathika</h3>
              
              <div className="flex items-start gap-4 mb-6">
                <div className="w-10 h-10 rounded-full bg-[#1c352d]/10 flex items-center justify-center text-[#1c352d] shrink-0 mt-1">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                </div>
                <div>
                  <p className="font-semibold text-gray-900 mb-1">Alamat</p>
                  <p className="text-gray-500 text-sm leading-relaxed whitespace-pre-line">
                    {adminProfile.alamat}
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4 mb-6">
                <div className="w-10 h-10 rounded-full bg-[#1c352d]/10 flex items-center justify-center text-[#1c352d] shrink-0 mt-1">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
                </div>
                <div>
                  <p className="font-semibold text-gray-900 mb-1">Kontak</p>
                  <p className="text-gray-500 text-sm mb-1.5 flex items-center gap-2">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
                    {adminProfile.email}
                  </p>
                  <p className="text-gray-500 text-sm flex items-center gap-2">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                    {adminProfile.noTelepon}
                  </p>
                </div>
              </div>
              
              <a href={adminProfile.linkMaps || "https://maps.app.goo.gl/4VJEM2aoFPAUSC4s7?g_st=iw"} target="_blank" rel="noopener noreferrer" className="w-full bg-[#1c352d] text-white font-semibold py-3 rounded-xl hover:bg-[#2c4c41] transition-colors shadow-md flex items-center justify-center gap-2 mt-2">
                Dapatkan Petunjuk Arah
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
              </a>

            </div>
          </div>
        </div>
      </section>

    </div>
  )
}
