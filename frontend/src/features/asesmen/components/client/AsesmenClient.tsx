"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Laptop,
  Loader2,
  Lock,
  Sparkles,
  X,
} from "lucide-react"
import { useAsesmenClient } from "../../hooks/useAsesmenClient"
import ClientErrorState from "@/components/shared/ClientErrorState"
import PhoneInputField from "@/components/shared/PhoneInputField"
import { useAdminContact } from "@/hooks/useAdminContact"
import { useTenantContext } from "@/context/TenantContext"
import { psikotesService } from "@/services/psikotes.service"
import { markPsikotesDetailOrigin } from "@/features/psikotes/utils/navigationHistory"

export default function AsesmenClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isBiro, slug, biroProfile } = useTenantContext()
  const { getWhatsAppUrl } = useAdminContact()

  const {
    selectedAsesmen,
    isLoading,
    isError,
    errorMessage,
    refetch,
    metode,
    setMetode,
    allowsOnline,
    allowsOffline,
    selectedOfflinePlan,
    setSelectedOfflinePlan,
    activeHeroImage,
    offlineCheckoutUrl,
    onlineCheckoutUrl,
    withBiro,
  } = useAsesmenClient()

  // State modal verifikasi tiket / kode akses (sama seperti Psikotes Berbayar)
  const [showTicketModal, setShowTicketModal] = useState(false)
  const [ticketKode, setTicketKode] = useState("")
  const [ticketWa, setTicketWa] = useState("")
  const [ticketLoading, setTicketLoading] = useState(false)
  const [ticketError, setTicketError] = useState<string | null>(null)
  const [ticketSuccess, setTicketSuccess] = useState<string | null>(null)

  useEffect(() => {
    const kodeParam = searchParams.get("kode")
    if (kodeParam) {
      setTicketKode(kodeParam)
      setShowTicketModal(true)
    }
  }, [searchParams])

  const handleVerifyTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedAsesmen) return

    const cleanDigits = ticketWa.replace(/\D/g, "")
    const local = cleanDigits.startsWith("62") ? cleanDigits.slice(2) : cleanDigits

    if (!ticketKode.trim()) {
      setTicketError("Kode akses / nomor order wajib diisi.")
      return
    }
    if (!ticketWa.trim() || !local) {
      setTicketError("Nomor WhatsApp pembeli wajib diisi.")
      return
    }
    if (!local.startsWith("8")) {
      setTicketError("Nomor tidak valid. Nomor WhatsApp harus diawali angka 8 (contoh: +62 812-xxxx-xxxx).")
      return
    }
    if (local.length < 9) {
      setTicketError("Nomor WhatsApp terlalu pendek (minimal 10 digit, contoh: +62 812-3456-7890).")
      return
    }
    if (local.length > 13) {
      setTicketError("Nomor WhatsApp terlalu panjang (maksimal 14 digit angka).")
      return
    }

    setTicketLoading(true)
    setTicketError(null)
    setTicketSuccess(null)

    try {
      const res = await psikotesService.verifyTicket({
        kode_akses: ticketKode.trim(),
        no_telepon: ticketWa.trim(),
        id_paket: selectedAsesmen.id,
        ...(isBiro && biroProfile?.id ? { id_biro: biroProfile.id } : {}),
        ...(isBiro && slug ? { biro_slug: slug } : {}),
      })

      if (res && res.success && res.data) {
        const resData = res.data as any
        const currentId = selectedAsesmen.id.toLowerCase()
        const ticketTestId = String(resData.test_id || "").toLowerCase()
        const ticketLayananId = String(resData.id_layanan_asesmen || "").toLowerCase()

        const isPaketMatched =
          !currentId ||
          ticketTestId === currentId ||
          ticketLayananId === currentId

        if (!isPaketMatched) {
          setTicketError(
            `Kode tiket tidak valid untuk asesmen ini. Tiket Anda terdaftar untuk paket "${resData.judul_paket || "lain"}".`
          )
          return
        }

        if (resData.access_token) {
          try {
            localStorage.setItem(
              `empathika_psikotes_token_${resData.booking_id}`,
              resData.access_token
            )
            if (resData.kode_akses) {
              localStorage.setItem(
                `empathika_psikotes_token_${resData.kode_akses}`,
                resData.access_token
              )
            }
          } catch {}
        }

        if (resData.status_pengerjaan === "MENUNGGU_REVIEW") {
          setTicketSuccess("Asesmen sedang ditelaah oleh psikolog. Mengalihkan ke halaman status hasil...")
          setTimeout(() => {
            markPsikotesDetailOrigin(selectedAsesmen.id)
            router.push(resData.redirect_url as any)
          }, 1000)
        } else if (resData.status_pengerjaan === "SELESAI") {
          setTicketSuccess("Laporan hasil asesmen resmi sudah terbit. Mengalihkan ke halaman hasil...")
          setTimeout(() => {
            markPsikotesDetailOrigin(selectedAsesmen.id)
            router.push(resData.redirect_url as any)
          }, 1000)
        } else {
          setTicketSuccess("Kode tiket valid! Mengalihkan ke halaman pengerjaan asesmen...")
          setTimeout(() => {
            markPsikotesDetailOrigin(selectedAsesmen.id)
            router.push(resData.redirect_url as any)
          }, 800)
        }
      } else {
        setTicketError("Kode akses tidak valid atau tidak ditemukan.")
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Kode akses atau nomor WhatsApp pembeli tidak sesuai. Mohon periksa kembali."
      setTicketError(msg)
    } finally {
      setTicketLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-[#f8f9fa] font-sans px-4">
        <Loader2 className="w-9 h-9 animate-spin text-[#561269] mb-3" />
        <p className="text-sm font-semibold text-gray-500">Memuat detail layanan asesmen...</p>
      </div>
    )
  }

  if (isError || !selectedAsesmen) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-[#f8f9fa] font-sans px-4 py-16">
        <div className="max-w-md w-full">
          <ClientErrorState
            title="Layanan Asesmen Tidak Tersedia"
            message={
              errorMessage ||
              "Layanan asesmen yang Anda tuju tidak ditemukan atau belum aktif di database."
            }
            onRetry={refetch}
            retryText="Muat Ulang"
          />
          <div className="mt-6 text-center">
            <Link
              href={withBiro("/layanan?category=05") as any}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#561269] hover:underline"
            >
              ← Kembali ke Daftar Layanan Asesmen
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const activeOfflinePrice =
    selectedOfflinePlan === "weekend" ? selectedAsesmen.weekend : selectedAsesmen.weekday

  const offlineGuidelines = [
    "Hadir di klinik maksimal 15 menit sebelum sesi dimulai untuk proses registrasi ulang.",
    "Membawa kartu identitas diri yang masih berlaku (KTP / Kartu Pelajar / Mahasiswa).",
    "Pastikan kondisi fisik cukup istirahat agar hasil asesmen lebih optimal.",
    "Pemilihan tanggal dan jam sesi dilakukan pada halaman penjadwalan berikutnya.",
  ]

  const onlineGuidelines =
    selectedAsesmen.guidelines.length > 0
      ? selectedAsesmen.guidelines
      : [
          "Pastikan koneksi internet stabil selama proses pengerjaan berlangsung.",
          "Kerjakan di tempat yang tenang tanpa gangguan agar hasil lebih akurat.",
          "Jawablah setiap pernyataan dengan jujur sesuai kondisi Anda saat ini.",
        ]

  const activeGuidelines = metode === "offline" ? offlineGuidelines : onlineGuidelines

  return (
    <div className="w-full font-sans bg-[#f8f9fa] pt-24 sm:pt-28 pb-24">
      {/* MAIN CONTENT AREA — Banner 16:9 di Tengah (Matching PsikotesDetailClient) */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto mb-8 sm:mb-10">
          <div className="relative w-full aspect-[16/9] rounded-3xl overflow-hidden shadow-sm border border-gray-100 bg-white">
            {activeHeroImage ? (
              <img
                src={activeHeroImage}
                alt={selectedAsesmen.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#561269] to-[#7e22ce] flex items-center justify-center p-8 text-center">
                <div>
                  <Sparkles className="w-10 h-10 text-amber-300 mx-auto mb-3" />
                  <p className="text-white font-bold text-lg">{selectedAsesmen.title}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 items-start">
          {/* Left Column: Title, Description & Guidelines */}
          <div className="w-full lg:w-2/3">
            <div className="bg-white rounded-[2.5rem] p-6 sm:p-10 md:p-12 shadow-sm border border-gray-100 flex flex-col gap-8">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight leading-tight mb-3.5">
                  {selectedAsesmen.title}
                </h1>
                <p className="text-gray-600 text-sm sm:text-base leading-relaxed font-normal whitespace-pre-line">
                  {selectedAsesmen.description ||
                    selectedAsesmen.subtitle ||
                    "Layanan asesmen psikologis terstandar bersama tim profesional untuk membantu memahami kondisi, potensi, dan kebutuhan perkembangan Anda."}
                </p>
                {selectedAsesmen.targetAudience && (
                  <p className="text-xs sm:text-sm text-gray-500 font-medium mt-3">
                    Sasaran peserta:{" "}
                    <span className="text-gray-800 font-semibold">
                      {selectedAsesmen.targetAudience}
                    </span>
                  </p>
                )}
              </div>

              {/* Guidelines */}
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3.5 flex items-center gap-2 tracking-tight">
                  <svg
                    className="w-5 h-5 text-[#d97706]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                  {metode === "offline" ? "Panduan Sesi Tatap Muka" : "Panduan Pengisian"}
                </h2>
                <div className="bg-amber-50/60 rounded-2xl p-5 sm:p-6 border border-amber-100 shadow-xs">
                  <ul className="space-y-3">
                    {activeGuidelines.map((guide, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center font-bold text-[#d97706] shadow-xs shrink-0 text-xs border border-amber-200/50 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="text-gray-700 leading-relaxed text-sm font-normal">
                          {guide}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 pt-3.5 border-t border-amber-200/50">
                    <p className="text-gray-600 text-xs sm:text-sm font-medium leading-relaxed text-center">
                      {metode === "offline"
                        ? "Tim psikolog kami siap mendampingi sesi asesmen tatap muka Anda dengan nyaman dan profesional."
                        : "Selamat mengerjakan! Semoga asesmen ini membantu Anda mendapatkan gambaran yang jelas dan akurat."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Sidebar with Method Switcher & Interactive CTA */}
          <div className="lg:w-1/3 w-full lg:sticky lg:top-24 lg:self-start">
            <div className="bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-lg border border-gray-100 flex flex-col gap-6">
              {/* Switcher Metode: Offline / Online */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Pilih Metode Asesmen
                </p>
                <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#f8f9fa] rounded-2xl border border-gray-100">
                  <button
                    type="button"
                    onClick={() => allowsOffline && setMetode("offline")}
                    disabled={!allowsOffline}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                      !allowsOffline
                        ? "text-gray-400 cursor-not-allowed opacity-60"
                        : metode === "offline"
                          ? "bg-white text-gray-900 shadow-xs border border-gray-100"
                          : "text-gray-500 hover:text-gray-900 cursor-pointer"
                    }`}
                  >
                    {!allowsOffline ? (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Building2 className="w-4 h-4 shrink-0 text-[#561269]" />
                    )}
                    <span>Offline</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => allowsOnline && setMetode("online")}
                    disabled={!allowsOnline}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                      !allowsOnline
                        ? "text-gray-400 cursor-not-allowed opacity-60"
                        : metode === "online"
                          ? "bg-white text-gray-900 shadow-xs border border-gray-100"
                          : "text-gray-500 hover:text-gray-900 cursor-pointer"
                    }`}
                  >
                    {!allowsOnline ? (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Laptop className="w-4 h-4 shrink-0 text-[#561269]" />
                    )}
                    <span>Online</span>
                  </button>
                </div>
                {(!allowsOffline || !allowsOnline) && (
                  <p className="text-[11px] text-gray-500 leading-snug">
                    {!allowsOffline && allowsOnline
                      ? "Layanan ini saat ini hanya tersedia secara Online."
                      : allowsOffline && !allowsOnline
                        ? "Layanan ini saat ini hanya tersedia secara Offline (Tatap Muka)."
                        : "Kedua metode sedang dinonaktifkan oleh admin."}
                  </p>
                )}
              </div>

              {/* Info Spesifikasi Layanan (Hanya Offline) */}
              {metode === "offline" && (
                <div className="flex items-center justify-between gap-3 py-3 border-y border-gray-100">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Estimasi Durasi Sesi
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-gray-900 text-right">
                    {selectedAsesmen.duration}
                  </span>
                </div>
              )}

              {/* Detail Plan: Offline vs Online */}
              {metode === "offline" ? (
                <div className="flex flex-col gap-5">
                  {/* Weekday vs Weekend Toggle */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedOfflinePlan("weekday")}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        selectedOfflinePlan === "weekday"
                          ? "border-[#561269] bg-purple-50/40 ring-1 ring-[#561269]"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                    >
                      <span className="block text-xs font-bold text-gray-900">Weekday</span>
                      <span className="block text-[11px] text-gray-500 mt-0.5">
                        Senin – Jumat
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedOfflinePlan("weekend")}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        selectedOfflinePlan === "weekend"
                          ? "border-[#561269] bg-purple-50/40 ring-1 ring-[#561269]"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                    >
                      <span className="block text-xs font-bold text-gray-900">Weekend</span>
                      <span className="block text-[11px] text-gray-500 mt-0.5">
                        Sabtu – Minggu
                      </span>
                    </button>
                  </div>

                  {/* Card Harga & Benefit Offline (Matching Psikotes Paid Plan) */}
                  <div className="flex flex-col gap-5 p-5 rounded-2xl bg-gradient-to-b from-purple-50/60 to-white border border-purple-100">
                    <div>
                      <span className="text-[11px] text-gray-500 block">
                        Total Biaya Sesi Tatap Muka
                      </span>
                      <div className="flex items-baseline gap-2 pt-1">
                        <span className="text-3xl sm:text-4xl font-extrabold text-[#561269] tracking-tight">
                          {activeOfflinePrice}
                        </span>
                        <span className="text-xs text-gray-400 font-medium">/ sesi</span>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-purple-100/80 pt-3 text-xs text-gray-700">
                      <p className="font-bold text-gray-900">Termasuk dalam sesi ini:</p>
                      {selectedAsesmen.offlineBenefits.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#561269] shrink-0 mt-0.5" />
                          <span className="leading-snug">{item}</span>
                        </div>
                      ))}
                    </div>

                    {!allowsOffline ? (
                      <button
                        type="button"
                        disabled
                        className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-gray-200 text-gray-400 font-extrabold text-sm sm:text-base cursor-not-allowed border border-gray-300"
                      >
                        <span>Metode Offline Ditutup</span>
                      </button>
                    ) : (
                      <Link
                        href={offlineCheckoutUrl as any}
                        className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-extrabold text-sm sm:text-base transition-all duration-200 shadow-md hover:shadow-lg active:scale-98 cursor-pointer"
                      >
                        <Calendar className="w-4 h-4" />
                        <span>Lanjut Pilih Jadwal</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-5 p-5 rounded-2xl bg-gradient-to-b from-purple-50/60 to-white border border-purple-100">
                  <div>
                    <span className="text-[11px] text-gray-500 block">
                      Total Biaya Akses Online
                    </span>
                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="text-3xl sm:text-4xl font-extrabold text-[#561269] tracking-tight">
                        {selectedAsesmen.onlinePrice}
                      </span>
                      <span className="text-xs text-gray-400 font-medium">/ 1x asesmen</span>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-purple-100/80 pt-3 text-xs text-gray-700">
                    <p className="font-bold text-gray-900">Termasuk dalam paket ini:</p>
                    {selectedAsesmen.onlineBenefits.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#561269] shrink-0 mt-0.5" />
                        <span className="leading-snug">{item}</span>
                      </div>
                    ))}
                  </div>

                  {!allowsOnline ? (
                    <button
                      type="button"
                      disabled
                      className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-gray-200 text-gray-400 font-extrabold text-sm sm:text-base cursor-not-allowed border border-gray-300"
                    >
                      <span>Metode Online Ditutup</span>
                    </button>
                  ) : (
                    <Link
                      href={onlineCheckoutUrl as any}
                      className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-extrabold text-sm sm:text-base transition-all duration-200 shadow-md hover:shadow-lg active:scale-98 cursor-pointer"
                    >
                      <span>Lanjut ke Pembayaran</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}

                  {/* Link Akses Tiket (Sama seperti Psikotes Berbayar) */}
                  {allowsOnline && (
                    <div className="text-center -mt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTicketError(null)
                          setTicketSuccess(null)
                          setShowTicketModal(true)
                        }}
                        className="text-xs text-gray-500 hover:text-[#561269] transition inline-block cursor-pointer font-medium"
                      >
                        <span>
                          Sudah bayar?{" "}
                          <span className="font-semibold text-[#561269] underline underline-offset-2 hover:text-[#763E8B]">
                            Masukkan kode akses di sini
                          </span>
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* MODAL VERIFIKASI TIKET ASESMEN ONLINE */}
      {showTicketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-gray-100 relative">
            <button
              type="button"
              onClick={() => setShowTicketModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-3 pr-8">
              <h3 className="text-xl font-bold text-gray-900">Akses Tiket Asesmen</h3>
            </div>

            <p className="text-xs text-gray-600 mb-5 leading-relaxed">
              Jika Anda sudah membeli layanan asesmen online ini, masukkan kode akses transaksi dan nomor WhatsApp pembeli untuk melanjutkan. Tiket pengerjaan dan akses hasil aktif selama 3 bulan.
            </p>

            {ticketError && (
              <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span className="leading-snug">{ticketError}</span>
              </div>
            )}

            {ticketSuccess && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span className="leading-snug">{ticketSuccess}</span>
              </div>
            )}

            <form onSubmit={handleVerifyTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                  Kode Akses / Nomor Order <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={ticketKode}
                  onChange={(e) => setTicketKode(e.target.value.toUpperCase())}
                  placeholder="Contoh: PSI-20261107-1234"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#561269] focus:border-transparent font-mono uppercase"
                />
              </div>

              <div>
                <PhoneInputField
                  label="No WhatsApp"
                  required
                  value={ticketWa}
                  onChange={(val) => setTicketWa(val)}
                  placeholder="+62 821-7373-9213"
                  inputClassName="px-4 py-3 rounded-xl border-gray-200 text-sm focus:border-[#561269] focus:ring-1 focus:ring-[#561269]"
                  helperText="Nomor kontak yang dimasukkan saat proses pembayaran."
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={ticketLoading}
                  className="w-full py-3.5 rounded-xl bg-[#561269] hover:bg-[#763E8B] text-white font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer shadow-md"
                >
                  {ticketLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memverifikasi...</span>
                    </>
                  ) : (
                    <>
                      <span>Verifikasi &amp; Masuk Asesmen</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              <div className="pt-3 border-t border-gray-100 text-center">
                <p className="text-xs text-gray-500">
                  Lupa kode akses atau nomor WhatsApp?{" "}
                  <a
                    href={getWhatsAppUrl(`Halo Admin Empathika, saya lupa kode akses tiket asesmen ${selectedAsesmen.title} saya. Mohon bantuannya.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#561269] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Hubungi Admin</span>
                  </a>
                </p>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
