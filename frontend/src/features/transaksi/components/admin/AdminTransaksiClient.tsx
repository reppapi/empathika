"use client"

import { useState, useMemo, useRef, useEffect, useCallback } from "react"
import { useSearchParams } from "next/navigation"
import { AdminStatusBadge } from "@/components/shared/AdminStatusBadge"
import { transaksiService } from "@/services/transaksi.service"
import { invoiceService } from "@/services/invoice.service"
import { formatOrderId, formatIndoPhoneWithPrefix } from "@/lib/utils"
import { AlertCircle, RotateCcw, X, DollarSign, Clock, CheckCircle2, ChevronDown } from "lucide-react"

type JenisLayanan = "semua" | "konseling" | "psikotes" | "pelatihan peer helper" | "event" | "asesment"
type StatusFilter = "semua" | "Menunggu Pembayaran" | "Lunas" | "Refunded" | "Gagal"

const LAYANAN_OPTIONS: { id: JenisLayanan; label: string }[] = [
  { id: "semua", label: "Semua Layanan" },
  { id: "konseling", label: "Konseling" },
  { id: "psikotes", label: "Psikotes" },
  { id: "pelatihan peer helper", label: "Pelatihan Peer Helper" },
  { id: "event", label: "Event" },
  { id: "asesment", label: "Asesment" },
]

// ── Modal Konfirmasi Refund ──
function ModalRefundTransaksi({
  transaksi,
  onClose,
  onConfirm,
}: {
  transaksi: any | null
  onClose: () => void
  onConfirm: (id: string, alasan: string) => Promise<void>
}) {
  const [alasan, setAlasan] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (transaksi) {
      setAlasan("")
      setErrorMsg(null)
    }
  }, [transaksi])

  if (!transaksi) return null

  const totalNominal = Number(
    transaksi.total ??
    transaksi.jumlah ??
    transaksi.total_harga ??
    transaksi.subtotal ??
    0
  )

  // Evaluasi aturan refund baru berdasarkan selisih waktu terhadap jadwal sesi:
  // - > H-3 (> 72 jam): 100% penuh (potongan 0%)
  // - H-3 s.d > 3 jam: 70% dikembalikan (potongan 30%)
  // - <= 3 jam: Refund tidak berlaku lagi (tombol konfirmasi disabled abu-abu)
  const booking = transaksi.booking_konsultasi || transaksi.booking || {}
  const jadwal = booking.jadwal || {}
  const client = transaksi.client || transaksi.user || transaksi.klien || {}
  const layanan = booking.layanan || {}

  let hoursUntilSession = 999
  let isPast3Jam = false
  let isFullRefund = true
  let persenRefund = 100
  let persenPotongan = 0

  if (jadwal.tanggal && jadwal.jam_mulai) {
    try {
      const d = new Date(jadwal.tanggal)
      const t = new Date(jadwal.jam_mulai)
      // Representasi waktu sesi WIB
      const sessionDate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), t.getUTCHours() - 7, t.getUTCMinutes(), 0, 0))
      hoursUntilSession = (sessionDate.getTime() - Date.now()) / (1000 * 60 * 60)
    } catch {
      hoursUntilSession = 999
    }
  }

  if (hoursUntilSession <= 3) {
    isPast3Jam = true
    persenRefund = 0
    persenPotongan = 100
  } else if (hoursUntilSession <= 72) {
    isFullRefund = false
    persenRefund = 70
    persenPotongan = 30
  } else {
    isFullRefund = true
    persenRefund = 100
    persenPotongan = 0
  }

  const refundKlien = Math.floor((totalNominal * persenRefund) / 100)
  const nominalPotongan = totalNominal - refundKlien

  const isOffline = (booking.metode || "").toUpperCase() === "OFFLINE"
  const persenPsikolog = isOffline ? 60 : 50
  const potPsikolog = Math.floor((nominalPotongan * persenPsikolog) / 100)
  const potEmpathika = nominalPotongan - potPsikolog

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(val)

  const totalStr = formatRupiah(totalNominal)
  const refundKlienStr = formatRupiah(refundKlien)
  const nominalPotonganStr = formatRupiah(nominalPotongan)
  const potEmpathikaStr = formatRupiah(potEmpathika)
  const potPsikologStr = formatRupiah(potPsikolog)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isPast3Jam) {
      setErrorMsg("Refund tidak dapat dilakukan karena waktu sesi tersisa kurang dari 3 jam.")
      return
    }
    if (!alasan.trim()) {
      setErrorMsg("Alasan refund wajib diisi oleh Admin")
      return
    }
    try {
      setIsSubmitting(true)
      setErrorMsg(null)
      await onConfirm(transaksi.id, alasan.trim())
      onClose()
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || err?.message || "Gagal memproses refund. Silakan coba lagi.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const klienName =
    client.nama ||
    client.name ||
    transaksi.nama_klien ||
    transaksi.nama_user ||
    "Klien"

  const layananName =
    layanan.nama ||
    layanan.nama_layanan ||
    transaksi.nama_layanan ||
    transaksi.layanan ||
    "-"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm font-poppins">
      <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-md p-6 sm:p-7 relative overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-gray-100 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${isPast3Jam ? "bg-gray-100 text-gray-500" : isFullRefund ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 leading-tight">
                Konfirmasi Refund Transaksi
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {isPast3Jam
                  ? "Batas refund terlewati (≤ 3 jam sebelum sesi)"
                  : isFullRefund
                  ? "Refund Penuh 100% (> H-3 / > 72 jam sebelum sesi)"
                  : "Potongan 30% • 70% Dikembalikan (H-3 s.d 3 jam)"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ringkasan */}
        <div className="space-y-3 mb-5 text-xs">
          <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100 space-y-2">
            <div className="flex justify-between items-center text-gray-600">
              <span className="font-medium">Klien</span>
              <span className="font-bold text-gray-900">{klienName}</span>
            </div>
            <div className="flex justify-between items-center text-gray-600">
              <span className="font-medium">Layanan</span>
              <span className="font-bold text-gray-900">{layananName}</span>
            </div>
            <div className="flex justify-between items-center text-gray-600">
              <span className="font-medium">ID Tiket / Pesanan</span>
              <span className="font-bold text-gray-900">{formatOrderId(transaksi.kode_pesanan || transaksi.booking_konsultasi?.kode_pesanan || transaksi.booking_event?.kode_tiket || transaksi.order_id || transaksi.kode_transaksi)}</span>
            </div>
            <div className="flex justify-between items-center text-gray-600">
              <span className="font-medium">Order ID (Ref Pembayaran)</span>
              <span className="font-mono text-xs font-semibold text-gray-700">{transaksi.kode_transaksi || transaksi.order_id || "-"}</span>
            </div>
            <div className="flex justify-between items-center text-gray-600">
              <span className="font-medium">Total Pembayaran</span>
              <span className="font-bold text-gray-800">{totalStr}</span>
            </div>

            <div className="border-t border-gray-200/80 pt-2 space-y-1.5">
              <div className="flex justify-between items-center text-emerald-700 font-semibold">
                <span className="flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Dikembalikan ke Klien ({persenRefund}%)
                </span>
                <span className="font-extrabold text-sm text-emerald-700">{refundKlienStr}</span>
              </div>
              <div className="flex justify-between items-center text-[11px] text-amber-700 font-medium">
                <span>Potongan yang Ditahan ({persenPotongan}%)</span>
                <span className="font-semibold">{nominalPotonganStr}</span>
              </div>
              {nominalPotongan > 0 && (
                <>
                  <div className="flex justify-between items-center text-[11px] text-gray-500 pl-3">
                    <span>↳ Hak Psikolog ({persenPsikolog}%)</span>
                    <span className="font-semibold text-gray-700">{potPsikologStr}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-gray-500 pl-3">
                    <span>↳ Operasional Empathika ({100 - persenPsikolog}%)</span>
                    <span className="font-semibold text-gray-700">{potEmpathikaStr}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {isPast3Jam ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2.5 text-red-900">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <p className="font-semibold text-[11px] leading-snug">
                Refund tidak dapat diajukan karena sesi konseling dimulai kurang dari 3 jam lagi atau sudah lewat.
              </p>
            </div>
          ) : isFullRefund ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-2.5 text-emerald-900">
              <AlertCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="font-semibold text-[11px] leading-snug">
                Pengajuan diajukan lebih dari 3 hari (H-3 / 72 jam) sebelum sesi: Dana dikembalikan 100% penuh kepada klien.
              </p>
            </div>
          ) : (
            <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3 flex items-start gap-2.5 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="font-semibold text-[11px] leading-snug">
                Pengajuan berada di rentang H-3 s.d 3 jam sebelum sesi: Dikenakan potongan 30% dan 70% dikembalikan ke klien.
              </p>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Alasan Refund <span className="text-red-500">*</span>
            </label>
            <textarea
              value={alasan}
              onChange={(e) => {
                setAlasan(e.target.value)
                if (errorMsg) setErrorMsg(null)
              }}
              disabled={isPast3Jam}
              rows={3}
              placeholder="Contoh: Klien berhalangan hadir dan mengajukan pembatalan sesuai ketentuan waktu"
              className="w-full text-xs rounded-xl border border-gray-300 p-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] transition disabled:bg-gray-100 disabled:text-gray-400"
              required
            />
            {errorMsg && (
              <p className="text-[11px] font-semibold text-red-600 mt-1">{errorMsg}</p>
            )}
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2.5 rounded-full border border-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-50 transition cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isPast3Jam}
              className={`flex-1 py-2.5 rounded-full text-xs font-bold transition shadow-sm flex items-center justify-center gap-1.5 ${
                isPast3Jam
                  ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                  : "bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : isPast3Jam ? (
                "Batas Refund Lewat (≤ 3 Jam)"
              ) : (
                "Konfirmasi Refund"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Helper: normalize Prisma API response → display shape ──
function normalizeTransaksi(raw: any) {
  const booking = raw.booking_konsultasi || raw.booking || {}
  const bookingPsikotes = raw.booking_psikotes || {}
  const bookingEvent = raw.booking_event || {}
  const client = raw.client || raw.user || raw.klien || {}
  const layanan = booking.layanan || {}
  const jadwal = booking.jadwal || booking.jadwal_slot || {}
  const psikolog = jadwal.psikolog || booking.psikolog || {}
  const psikologAccount = psikolog.account || {}

  let parsedDataPembayaran: any = null
  if (raw.data_pembayaran) {
    try {
      parsedDataPembayaran =
        typeof raw.data_pembayaran === "string"
          ? JSON.parse(raw.data_pembayaran)
          : raw.data_pembayaran
    } catch {
      parsedDataPembayaran = null
    }
  }

  // Tentukan jenis layanan
  const rawTipe = (raw.tipe_transaksi || "").toUpperCase()
  const rawLayananText = (
    layanan.nama ||
    layanan.nama_layanan ||
    raw.nama_layanan ||
    raw.layanan ||
    booking.deskripsi_trauma ||
    ""
  ).toLowerCase()
  const isAsesmenTrx =
    raw.kode_pesanan?.startsWith("ASES-") ||
    layanan.kategori?.toLowerCase().includes("asesmen") ||
    jadwal.tipe_jadwal === "ASESMEN" ||
    rawLayananText.includes("asesmen")

  let jenisLayanan: JenisLayanan = "konseling"
  if (rawTipe === "PSIKOTES" || bookingPsikotes.id || raw.booking_psikotes) {
    jenisLayanan = "psikotes"
  } else if (rawTipe === "EVENT" || bookingEvent.id || raw.booking_event) {
    jenisLayanan = "event"
  } else if (isAsesmenTrx) {
    jenisLayanan = "asesment"
  } else {
    const jenisRaw = (layanan.kategori || raw.tipe_transaksi || "konseling")
      .toLowerCase()
      .replace(/_/g, " ")

    const jenisMap: Record<string, JenisLayanan> = {
      konseling: "konseling",
      konsultasi: "konseling",
      psikotes: "psikotes",
      "pelatihan peer helper": "pelatihan peer helper",
      event: "event",
      asesment: "asesment",
      asesmen: "asesment",
    }
    jenisLayanan = (Object.keys(jenisMap).find((k) => jenisRaw.includes(k))
      ? jenisMap[Object.keys(jenisMap).find((k) => jenisRaw.includes(k))!]
      : "konseling") as JenisLayanan
  }

  // Nama layanan
  let namaLayanan = "–"
  if (jenisLayanan === "psikotes") {
    namaLayanan =
      bookingPsikotes.paket?.judul ||
      raw.nama_layanan ||
      "Paket Psikotes Berbayar"
  } else if (jenisLayanan === "event") {
    namaLayanan = bookingEvent.event?.judul || raw.nama_layanan || "Event Empathika"
  } else if (jenisLayanan === "asesment") {
    namaLayanan =
      layanan.nama ||
      layanan.nama_layanan ||
      raw.nama_layanan ||
      raw.layanan ||
      "Asesmen Minat Bakat (Offline)"
  } else {
    const baseNama = layanan.nama || layanan.nama_layanan || raw.nama_layanan || "–"
    const metodeBooking = (booking.metode || "").toUpperCase()
    if (metodeBooking === "OFFLINE") {
      namaLayanan = baseNama.replace(/\(Online\)/gi, "(Offline)")
      if (!namaLayanan.toLowerCase().includes("offline") && namaLayanan !== "–") {
        namaLayanan = `${namaLayanan} (Offline)`
      }
    } else if (metodeBooking === "ONLINE") {
      namaLayanan = baseNama.replace(/\(Offline\)/gi, "(Online)")
      if (!namaLayanan.toLowerCase().includes("online") && namaLayanan !== "–") {
        namaLayanan = `${namaLayanan} (Online)`
      }
    } else {
      namaLayanan = baseNama
    }
  }

  // Status transaksi
  const statusRaw = (raw.status_pembayaran || raw.status || "").toUpperCase()
  let status: "Lunas" | "Menunggu Pembayaran" | "Gagal" | "Refunded"
  if (statusRaw === "PAID" || statusRaw === "SUCCESS" || statusRaw === "LUNAS") {
    status = "Lunas"
  } else if (statusRaw === "REFUNDED") {
    status = "Refunded"
  } else if (
    statusRaw === "FAILED" ||
    statusRaw === "FAILURE" ||
    statusRaw === "EXPIRED" ||
    statusRaw === "GAGAL"
  ) {
    status = "Gagal"
  } else {
    status = "Menunggu Pembayaran"
  }

  const createdAt = raw.createdAt || raw.created_at ? new Date(raw.createdAt || raw.created_at) : new Date()
  const tanggalTransaksi = createdAt.toISOString().split("T")[0]

  const extractTime = (val: any): string => {
    if (!val) return ""
    if (typeof val === "string") {
      const isoMatch = val.match(/T(\d{2}):(\d{2})/)
      if (isoMatch) return `${isoMatch[1]}:${isoMatch[2]}`
      const match = val.match(/(\d{1,2}):(\d{2})/)
      if (match) return `${match[1].padStart(2, "0")}:${match[2]}`
    }
    const d = new Date(val)
    if (!isNaN(d.getTime())) {
      const hh = String(d.getUTCHours()).padStart(2, "0")
      const mm = String(d.getUTCMinutes()).padStart(2, "0")
      return `${hh}:${mm}`
    }
    return ""
  }

  let jadwalDisplay = "-"
  if (jadwal.tanggal) {
    const jd = new Date(jadwal.tanggal)
    const tglStr = jd.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    const jamMulai = extractTime(jadwal.jam_mulai)
    const jamSelesai = extractTime(jadwal.jam_selesai)
    const jamStr = jamMulai && jamSelesai ? `, ${jamMulai} - ${jamSelesai} WIB` : jamMulai ? `, ${jamMulai} WIB` : ""
    jadwalDisplay = `${tglStr}${jamStr}`
  } else if (jenisLayanan === "psikotes") {
    if (bookingPsikotes.hasil_tes || bookingPsikotes.status_pengerjaan === "SELESAI") {
      const tglSelesai = bookingPsikotes.hasil_tes?.tanggal_selesai
        ? new Date(bookingPsikotes.hasil_tes.tanggal_selesai).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
        : ""
      jadwalDisplay = tglSelesai ? `Tes Selesai (${tglSelesai})` : "Tes Selesai"
    } else {
      jadwalDisplay = "Akses Mandiri • Berlaku 3 Bulan"
    }
  } else if (jenisLayanan === "event" && bookingEvent.event) {
    const ev = bookingEvent.event
    if (ev.tanggal) {
      const tgl = new Date(ev.tanggal).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
      const jam = extractTime(ev.jam_mulai)
      jadwalDisplay = `${tgl}${jam ? ` • ${jam} WIB` : ""}`
    } else {
      jadwalDisplay = "Event Terjadwal"
    }
  }

  const total = Number(raw.total || raw.jumlah || raw.total_harga || raw.nominal || 0)
  const biaya = Number(raw.biaya_admin || raw.biaya_layanan || 0)
  const subtotal = Number(raw.subtotal || (total - biaya) || 0)

  let psikologName: string | undefined =
    psikolog.nama_gelar ||
    psikologAccount.nama ||
    psikolog.nama ||
    psikolog.name ||
    undefined

  if (jenisLayanan === "psikotes") {
    if (bookingPsikotes.hasil_tes?.interpretasi?.grade) {
      psikologName = `Interpretasi: ${bookingPsikotes.hasil_tes.interpretasi.grade}`
    } else {
      psikologName = "Asesmen Mandiri Online"
    }
  } else if (jenisLayanan === "event") {
    psikologName = bookingEvent.event?.nama_pembicara || "Pemateri Empathika"
  }

  const paidAt = raw.tanggal_bayar || raw.paid_at
  const waktuPembayaran = paidAt
    ? new Date(paidAt).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " WIB"
    : undefined

  const isAsesmenOnlineTrx =
    Boolean((bookingPsikotes.riwayat_kesehatan as any)?.is_asesmen_online) ||
    String(bookingPsikotes.kode_akses || "").toUpperCase().startsWith("ASM-") ||
    String(raw.kode_transaksi || "").toUpperCase().startsWith("ASM-")
  const psikotesFallbackPrefix = isAsesmenOnlineTrx ? "EMP-ASM-" : "EMP-PSI-"
  const rawKodePesanan = booking.kode_pesanan || bookingEvent.kode_tiket || (bookingPsikotes.id ? (bookingPsikotes.kode_akses || (psikotesFallbackPrefix + raw.id?.slice(0, 8)?.toUpperCase())) : "") || "";
  const rawKodeTransaksi = raw.kode_transaksi || raw.order_id || raw.id?.slice(0, 8)?.toUpperCase() || "-";
  const formattedKodePesanan = formatOrderId(rawKodePesanan || rawKodeTransaksi);
  const formattedOrderId = rawKodeTransaksi !== "-" ? rawKodeTransaksi : formattedKodePesanan;

  // Format metode pembayaran yang user-friendly
  let metodePembayaranFormatted =
    raw.channel_pembayaran || raw.metode_pembayaran || raw.payment_type || "–"
  const rawMetode = String(raw.metode_pembayaran || "").toUpperCase()
  if (rawMetode === "TRANSFER_BANK") {
    metodePembayaranFormatted = raw.channel_pembayaran
      ? `${String(raw.channel_pembayaran).toUpperCase()} Virtual Account`
      : "Transfer Bank"
  } else if (rawMetode === "E_WALLET") {
    metodePembayaranFormatted = raw.channel_pembayaran
      ? String(raw.channel_pembayaran).toUpperCase()
      : "E-Wallet"
  } else if (rawMetode === "QRIS") {
    metodePembayaranFormatted = "QRIS"
  }

  const clientName =
    parsedDataPembayaran?.nama_pemesan ||
    parsedDataPembayaran?.nama ||
    client.nama ||
    bookingPsikotes.client?.nama ||
    bookingEvent.client?.nama ||
    client.name ||
    "–"

  const clientEmail =
    parsedDataPembayaran?.email_pemesan ||
    parsedDataPembayaran?.email ||
    client.email ||
    bookingPsikotes.client?.email ||
    bookingEvent.client?.email ||
    raw.email ||
    "–"

  const rawClientPhone =
    parsedDataPembayaran?.no_telepon_pemesan ||
    parsedDataPembayaran?.no_telepon ||
    parsedDataPembayaran?.phone ||
    client.no_telepon ||
    bookingPsikotes.client?.no_telepon ||
    bookingEvent.client?.no_telepon ||
    client.no_hp ||
    client.phone ||
    null

  const clientPhone = rawClientPhone ? formatIndoPhoneWithPrefix(rawClientPhone, rawClientPhone) : "–"

  const biroNama =
    raw.biro_tenant?.nama_biro ||
    client.biro?.nama_biro ||
    bookingPsikotes.client?.biro?.nama_biro ||
    bookingEvent.client?.biro?.nama_biro ||
    null

  return {
    id: raw.id,
    orderId: formattedOrderId,
    kodePesanan: formattedKodePesanan,
    kodeTransaksi: rawKodeTransaksi,
    invoiceNomor: raw.invoice?.nomor || "",
    biroNama,
    orderDate: createdAt.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " WIB",
    clientName,
    clientEmail,
    clientPhone,
    jenisLayanan,
    namaLayanan,
    psikologOrFasilitator: psikologName,
    jadwal: jadwalDisplay,
    status,
    subtotal,
    biayaLayanan: biaya,
    totalBayar: total,
    metodePembayaran: metodePembayaranFormatted,
    waktuPembayaran,
    tanggalTransaksi,
    // Status Refundable: Hanya Konseling dan Asesmen Offline yang bisa di-refund
    canRefund: (jenisLayanan === "konseling" || jenisLayanan === "asesment") && status === "Lunas" && !raw.status_pembayaran?.includes("REFUNDED"),
    // Informasi Refund
    isRefunded: raw.status_pembayaran === "REFUNDED",
    refundAt: raw.refund_at
      ? new Date(raw.refund_at).toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB"
      : null,
    refundAmount: raw.refund_amount ? Number(raw.refund_amount) : null,
    refundReason: raw.refund_reason || null,
    // Field rincian baru
    hargaDasar: raw.harga_dasar ? Number(raw.harga_dasar) : null,
    komisiBiro: raw.komisi_biro ? Number(raw.komisi_biro) : null,
    nominalDitahan: raw.nominal_ditahan ? Number(raw.nominal_ditahan) : null,
    nominalDikembalikan: raw.nominal_dikembalikan ? Number(raw.nominal_dikembalikan) : null,
    alasanPenahanan: raw.alasan_penahanan || null,
    // raw for refund
    _raw: raw,
  }
}

export default function AdminTransaksiClient() {
  const dateInputRef = useRef<HTMLInputElement>(null)
  const filterBtnRef = useRef<HTMLButtonElement>(null)
  const [filterDropdownPos, setFilterDropdownPos] = useState<{ top: number; right: number } | null>(null)
  const statusFilterBtnRef = useRef<HTMLButtonElement>(null)
  const [statusFilterDropdownPos, setStatusFilterDropdownPos] = useState<{ top: number; right: number } | null>(null)
  const [isStatusFilterOpen, setIsStatusFilterOpen] = useState(false)

  // Data state
  const [allTransaksi, setAllTransaksi] = useState<ReturnType<typeof normalizeTransaksi>[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [summary, setSummary] = useState<{ totalPendapatan: number; transaksiBerhasil: number; menungguBayar: number }>({
    totalPendapatan: 0,
    transaksiBerhasil: 0,
    menungguBayar: 0,
  })

  const searchParams = useSearchParams()

  // Filter State
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>("semua")
  const [selectedLayanan, setSelectedLayanan] = useState<JenisLayanan>("semua")
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  })
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string>("")

  // Sync parameter status dari URL (misal: saat diklik dari kartu dashboard /admin/transaksi?status=pending)
  useEffect(() => {
    const statusParam = searchParams.get("status")
    if (statusParam) {
      const lower = statusParam.toLowerCase()
      if (lower === "pending" || lower === "menunggu") {
        setSelectedStatus("Menunggu Pembayaran")
        setSelectedMonth("") // Reset batasan bulan agar pending dari bulan manapun dapat langsung terpantau
      } else if (lower === "paid" || lower === "lunas" || lower === "success") {
        setSelectedStatus("Lunas")
      } else if (lower === "refunded") {
        setSelectedStatus("Refunded")
      } else if (lower === "failed" || lower === "gagal") {
        setSelectedStatus("Gagal")
      }
    }
  }, [searchParams])

  // Tutup dropdown jika tombol Escape ditekan
  useEffect(() => {
    if (!isStatusFilterOpen && !isFilterOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsStatusFilterOpen(false)
        setIsFilterOpen(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isStatusFilterOpen, isFilterOpen])

  // Detail & Refund state
  const [selectedItem, setSelectedItem] = useState<ReturnType<typeof normalizeTransaksi> | null>(null)
  const [transaksiToRefund, setTransaksiToRefund] = useState<any | null>(null)

  // Toast
  const [toast, setToast] = useState<{ message: string; type: "success" | "danger" } | null>(null)

  const triggerToast = useCallback((message: string, type: "success" | "danger" = "success") => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }, [])

  // Fetch data
  const fetchTransaksi = useCallback(async () => {
    try {
      setIsLoading(true)
      setFetchError(null)
      // List tetap paginated — ambil semua untuk keperluan filter lokal
      const res = await transaksiService.getAllAdmin({ all: true })
      const normalized = (res.data || []).map(normalizeTransaksi)
      setAllTransaksi(normalized)
      if (normalized.length > 0 && !selectedItem) {
        setSelectedItem(normalized[0])
      }
    } catch (err: any) {
      setFetchError(err?.response?.data?.message || err?.message || "Gagal memuat data transaksi")
    } finally {
      setIsLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Fetch summary dari backend (aggregate DB) — akurat meski list di-paginate nanti
  const fetchSummary = useCallback(async (bulan?: number, tahun?: number, tanggal?: string) => {
    try {
      const res = await transaksiService.getSummary({ bulan, tahun, tanggal })
      if (res.data) setSummary(res.data)
    } catch {
      // silent — summary gagal tidak perlu blokir UI
    }
  }, [])

  useEffect(() => {
    fetchTransaksi()
  }, [fetchTransaksi])

  // Filter & Sort
  const filteredTransaksi = useMemo(() => {
    const list = allTransaksi.filter((item) => {
      if (selectedStatus !== "semua" && item.status !== selectedStatus) return false
      if (selectedLayanan !== "semua" && item.jenisLayanan !== selectedLayanan) return false
      if (selectedDate) {
        if (item.tanggalTransaksi !== selectedDate) return false
      } else if (selectedMonth) {
        if (!item.tanggalTransaksi.startsWith(selectedMonth)) return false
      }
      return true
    })
    return list.sort((a, b) => b.tanggalTransaksi.localeCompare(a.tanggalTransaksi))
  }, [allTransaksi, selectedStatus, selectedLayanan, selectedDate, selectedMonth])

  // Active detail item
  const activeDetailItem = useMemo(() => {
    if (!filteredTransaksi.length) return null
    const found = filteredTransaksi.find((t) => t.id === selectedItem?.id)
    return found || filteredTransaksi[0]
  }, [filteredTransaksi, selectedItem])

  // Label filter status aktif untuk tombol header daftar transaksi
  const activeStatusLabel = useMemo(() => {
    if (selectedStatus === "Menunggu Pembayaran") return "Menunggu"
    if (selectedStatus === "Lunas") return "Lunas"
    if (selectedStatus === "Refunded") return "Refunded"
    if (selectedStatus === "Gagal") return "Gagal"
    return "Semua"
  }, [selectedStatus])

  // Measure Detail Transaksi height so Daftar Transaksi can match it on desktop
  const detailCardRef = useRef<HTMLDivElement>(null)
  const [detailHeight, setDetailHeight] = useState<number | null>(null)
  const [isLgScreen, setIsLgScreen] = useState(false)

  useEffect(() => {
    const checkLg = () => {
      setIsLgScreen(window.innerWidth >= 1024)
    }
    checkLg()
    window.addEventListener("resize", checkLg)
    return () => window.removeEventListener("resize", checkLg)
  }, [])

  useEffect(() => {
    const el = detailCardRef.current
    if (!el) return

    const updateHeight = () => {
      if (el) {
        setDetailHeight(el.offsetHeight)
      }
    }

    updateHeight()

    const ro = new ResizeObserver(() => {
      updateHeight()
    })
    ro.observe(el)

    return () => ro.disconnect()
  }, [activeDetailItem])

  // Summary metrics — dihitung langsung dari DB via endpoint /admin/summary
  // Direfresh setiap kali filter bulan/tanggal berubah
  useEffect(() => {
    const now = new Date()
    if (selectedDate) {
      fetchSummary(undefined, undefined, selectedDate)
    } else if (selectedMonth) {
      const [y, m] = selectedMonth.split("-")
      fetchSummary(parseInt(m, 10), parseInt(y, 10))
    } else {
      fetchSummary(undefined, now.getFullYear())
    }
  }, [selectedDate, selectedMonth, fetchSummary])

  const pendapatanLabel = useMemo(() => {
    if (selectedDate) return "Total Pendapatan Hari Ini"
    if (selectedMonth) {
      const [y, m] = selectedMonth.split("-")
      const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
      return `Total Pendapatan ${monthNames[parseInt(m) - 1]} ${y}`
    }
    return `Total Pendapatan Tahun ${new Date().getFullYear()}`
  }, [selectedDate, selectedMonth])

  // Month label for select
  const getMonthLabel = (ym: string) => {
    const [y, m] = ym.split("-")
    const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
    return `${monthNames[parseInt(m) - 1]} ${y}`
  }

  // Generate month options: HANYA dari bulan saat ini mundur ke Januari (bulan masa depan tidak ditampilkan sebelum masuk)
  const monthOptions = useMemo(() => {
    const opts: string[] = []
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1 // 1 s.d. 12 (November = 11)

    for (let m = currentMonth; m >= 1; m--) {
      opts.push(`${currentYear}-${String(m).padStart(2, "0")}`)
    }
    return opts
  }, [])

  // Refund handler
  const handleRefund = async (id: string, alasan: string) => {
    await transaksiService.processRefund(id, { alasan })
    setAllTransaksi((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status: "Refunded" as any }
          : t
      )
    )
    triggerToast("Refund berhasil diproses.", "success")
  }

  // Invoice send handler - menggunakan modul Invoice backend dengan teks template resmi Empathika
  const handleSendInvoice = async (item: ReturnType<typeof normalizeTransaksi>) => {
    try {
      // Panggil backend invoice service untuk generate invoice dan format teks resmi
      const res = await invoiceService.getWaUrl(item.id)
      if (res?.url) {
        window.open(res.url, "_blank")
        // Tandai sudah terkirim di background
        try {
          await invoiceService.markSent(item.id)
        } catch {
          // ignore mark-sent non-critical failure
        }
        triggerToast("Invoice WhatsApp berhasil disiapkan & dibuka.", "success")
      }
    } catch (err: any) {
      triggerToast(err?.response?.data?.message || err?.message || "Gagal membuat invoice WhatsApp", "danger")
    }
  }

  // ── Render ──
  return (
    <div className="flex flex-col gap-6 font-poppins pb-16">
      {/* ── Top Bar Filter ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-3xl border border-gray-200/90 shadow-[0_2px_15px_rgba(0,0,0,0.03)]">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-gray-900">Pilih Periode Transaksi</h3>
          <p className="text-xs text-gray-500">
            Transaksi tahun {new Date().getFullYear()} • Riwayat tahun sebelumnya otomatis terhapus
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Dropdown Pilih Bulan (Khusus Tahun Ini) */}
          <div className="relative">
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value)
                setSelectedDate("")
              }}
              className="rounded-xl border border-gray-200 bg-white py-2.5 pl-3.5 pr-9 text-xs sm:text-sm font-semibold text-gray-700 hover:border-[#561269] focus:outline-none focus:ring-1 focus:ring-[#561269] transition cursor-pointer appearance-none shadow-sm"
            >
              <option value="">Semua Bulan ({new Date().getFullYear()})</option>
              {monthOptions.map((ym) => (
                <option key={ym} value={ym}>{getMonthLabel(ym)}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-4 w-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
              </svg>
            </div>
          </div>

          {/* Pilih Tanggal Spesifik (Opsional) */}
          <div className="relative">
            <input
              ref={dateInputRef}
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-gray-200 bg-white py-2.5 pl-3.5 pr-10 text-xs sm:text-sm font-semibold text-gray-700 hover:border-[#561269] focus:outline-none focus:ring-1 focus:ring-[#561269] transition cursor-pointer [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none shadow-sm"
            />
            <button
              type="button"
              onClick={() => {
                try { dateInputRef.current?.showPicker?.() }
                catch { dateInputRef.current?.focus() }
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#561269] transition-colors p-1 cursor-pointer"
              title="Pilih tanggal spesifik"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-4 w-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
              </svg>
            </button>
          </div>

          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate("")}
              className="text-xs text-[#561269] hover:underline font-semibold cursor-pointer"
            >
              Reset Tanggal
            </button>
          )}
        </div>
      </div>

      {/* ── Summary Cards (Interaktif untuk filter status instan) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => setSelectedStatus("semua")}
          className={`text-left rounded-3xl border bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.03)] flex flex-col justify-between transition-all cursor-pointer ${
            selectedStatus === "semua"
              ? "border-[#561269] ring-2 ring-[#561269]/20 shadow-md"
              : "border-gray-200/90 hover:border-gray-300 hover:shadow-sm"
          }`}
          title="Tampilkan semua transaksi"
        >
          <div className="flex items-center justify-between w-full">
            <p className="text-xs sm:text-sm font-semibold text-gray-500">{pendapatanLabel}</p>
            {selectedStatus === "semua" && (
              <span className="text-[10px] font-bold bg-purple-100 text-[#561269] px-2 py-0.5 rounded-full">
                Semua
              </span>
            )}
          </div>
          <p className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#561269] mt-2">
            Rp. {Number(summary.totalPendapatan || 0).toLocaleString("id-ID")}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus(selectedStatus === "Lunas" ? "semua" : "Lunas")}
          className={`text-left rounded-3xl border bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.03)] flex flex-col justify-between transition-all cursor-pointer ${
            selectedStatus === "Lunas"
              ? "border-emerald-600 ring-2 ring-emerald-600/20 bg-emerald-50/10 shadow-md"
              : "border-gray-200/90 hover:border-gray-300 hover:shadow-sm"
          }`}
          title="Klik untuk filter transaksi lunas"
        >
          <div className="flex items-center justify-between w-full">
            <p className="text-xs sm:text-sm font-semibold text-gray-500">Transaksi Berhasil</p>
            {selectedStatus === "Lunas" ? (
              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                Difilter
              </span>
            ) : (
              <span className="text-[10px] text-gray-400 font-medium">Klik filter</span>
            )}
          </div>
          <p className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-gray-900 mt-2">
            {summary.transaksiBerhasil}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus(selectedStatus === "Menunggu Pembayaran" ? "semua" : "Menunggu Pembayaran")}
          className={`text-left rounded-3xl border bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.03)] flex flex-col justify-between transition-all cursor-pointer ${
            selectedStatus === "Menunggu Pembayaran"
              ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/20 shadow-md"
              : "border-gray-200/90 hover:border-gray-300 hover:shadow-sm"
          }`}
          title="Klik untuk filter transaksi yang menunggu pembayaran"
        >
          <div className="flex items-center justify-between w-full">
            <p className="text-xs sm:text-sm font-semibold text-gray-500">Menunggu Pembayaran</p>
            {selectedStatus === "Menunggu Pembayaran" ? (
              <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                Difilter
              </span>
            ) : (
              <span className="text-[10px] text-gray-400 font-medium">Klik filter</span>
            )}
          </div>
          <p className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#E5A800] mt-2">
            {summary.menungguBayar}
          </p>
        </button>
      </div>

      {/* ── Daftar Transaksi ── */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Daftar Transaksi</h2>

          {/* Filter Status: Dropdown opsi pilihan dalam satu kotak rapi */}
          <div className="relative">
            <button
              type="button"
              ref={statusFilterBtnRef}
              onClick={() => setIsStatusFilterOpen(!isStatusFilterOpen)}
              className="flex items-center gap-2 rounded-full border border-gray-200/90 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-gray-800 shadow-sm hover:border-[#561269] hover:bg-gray-50/80 transition-all duration-300 ease-in-out cursor-pointer active:scale-95"
            >
              <span className="text-gray-400 font-medium text-xs">Status:</span>
              <span className="text-[#561269] font-bold transition-all duration-300 ease-in-out">
                {activeStatusLabel}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${
                  isStatusFilterOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isStatusFilterOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setIsStatusFilterOpen(false)}
                />
                <div
                  className="absolute right-0 top-full mt-2 z-20 w-56 rounded-2xl border border-gray-100 bg-white p-2 shadow-2xl ring-1 ring-black/5 text-left text-xs font-semibold animate-in fade-in zoom-in-95 duration-150"
                >
                  <p className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-gray-400">
                    Pilih Status
                  </p>
                  {(
                    [
                      { id: "semua", label: "Semua Status" },
                      { id: "Menunggu Pembayaran", label: "Menunggu Pembayaran" },
                      { id: "Lunas", label: "Lunas" },
                      { id: "Refunded", label: "Refunded" },
                      { id: "Gagal", label: "Gagal" },
                    ] as const
                  ).map((st) => {
                    const isSelected = selectedStatus === st.id
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setSelectedStatus(st.id)
                          setIsStatusFilterOpen(false)
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-purple-50 text-[#561269] font-bold"
                            : "text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        <span className={isSelected ? "font-bold text-[#561269]" : "font-semibold text-gray-800"}>
                          {st.label}
                        </span>
                        {isSelected && (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2.5}
                            stroke="currentColor"
                            className="h-3.5 w-3.5 text-[#561269]"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                          </svg>
                        )}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-gray-400 text-sm">
            <div className="w-6 h-6 border-2 border-[#561269] border-t-transparent rounded-full animate-spin mr-3" />
            Memuat data transaksi...
          </div>
        ) : fetchError ? (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-6 text-sm font-semibold text-center">
            {fetchError}
            <button
              type="button"
              onClick={fetchTransaksi}
              className="mt-3 block mx-auto text-xs text-[#561269] hover:underline font-bold"
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* ════ Kolom Kiri: List ════ */}
            <div
              className="lg:col-span-7 flex flex-col rounded-3xl border border-gray-200/90 bg-white shadow-[0_2px_15px_rgba(0,0,0,0.03)] overflow-hidden"
              style={isLgScreen && detailHeight ? { height: `${detailHeight}px` } : undefined}
            >
              {/* Header List */}
              <div className="bg-[#EFE8F3] px-5 py-3.5 flex items-center justify-between border-b border-purple-100 min-h-[58px] shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedStatus !== "semua" || selectedLayanan !== "semua") {
                        setSelectedStatus("semua")
                        setSelectedLayanan("semua")
                      }
                    }}
                    className="rounded-full px-4 py-2 text-xs sm:text-sm font-bold shadow-sm transition-all duration-300 ease-in-out flex items-center justify-center bg-white text-[#561269] hover:bg-white/90 active:scale-95 cursor-pointer"
                    title={
                      selectedStatus !== "semua"
                        ? "Klik untuk reset filter status kembali ke Semua"
                        : undefined
                    }
                  >
                    <span className="transition-all duration-300 ease-in-out inline-block">
                      {activeStatusLabel}
                    </span>
                  </button>
                </div>

                {/* Filter dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    ref={filterBtnRef}
                    onClick={() => setIsFilterOpen(!isFilterOpen)}
                    className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs sm:text-sm font-bold text-gray-800 shadow-sm hover:bg-gray-50 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4 text-[#561269]">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 0 1-.659 1.591l-5.432 5.432a2.25 2.25 0 0 0-.659 1.591v2.927a2.25 2.25 0 0 1-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 0 0-.659-1.591L3.659 7.409A2.25 2.25 0 0 1 3 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0 1 12 3Z" />
                    </svg>
                    <span>Filter {selectedLayanan !== "semua" ? `(${selectedLayanan})` : ""}</span>
                  </button>

                  {isFilterOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setIsFilterOpen(false)} />
                      <div
                        className="absolute right-0 top-full mt-2 z-20 w-56 rounded-2xl border border-gray-100 bg-white p-2 shadow-2xl ring-1 ring-black/5 text-left text-xs font-semibold animate-in fade-in zoom-in-95 duration-150"
                      >
                        <p className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-gray-400">Filter Layanan</p>
                        {LAYANAN_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSelectedLayanan(opt.id)
                              setIsFilterOpen(false)
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors ${selectedLayanan === opt.id
                                ? "bg-purple-50 text-[#561269] font-bold"
                                : "text-gray-700 hover:bg-gray-50"
                              }`}
                          >
                            <span>{opt.label}</span>
                            {selectedLayanan === opt.id && (
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-3.5 w-3.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                              </svg>
                            )}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* List Items */}
              <div className="divide-y divide-gray-100 flex-1 min-h-0 max-h-[500px] lg:max-h-none overflow-y-auto admin-table-scrollbar scroll-smooth">
                {filteredTransaksi.length === 0 ? (
                  <div className="p-12 text-center text-gray-400 text-sm">
                    Tidak ada transaksi yang cocok dengan filter.
                  </div>
                ) : (
                  filteredTransaksi.map((item) => {
                    const isSelected = (activeDetailItem?.id ?? selectedItem?.id) === item.id
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className={`relative p-4 sm:p-5 sm:pr-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 cursor-pointer transition-all duration-300 ease-in-out ${isSelected ? "bg-[#F7F0FA]" : "hover:bg-gray-50/90"
                          }`}
                      >
                        {isSelected && (
                          <div className="absolute inset-y-0 left-0 w-[5px] bg-[#561269]" />
                        )}
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-bold tracking-wider text-[#561269] bg-purple-50 px-2 py-0.5 rounded border border-purple-200/60 uppercase">
                              Tiket: {item.kodePesanan}
                            </span>
                            {item.kodeTransaksi && item.kodeTransaksi !== "-" && (
                              <span className="text-[10px] font-semibold text-gray-500 tracking-wide font-mono">
                                Order: {item.kodeTransaksi}
                              </span>
                            )}
                            {item.biroNama && (
                              <span className="text-[10px] font-medium text-purple-700 bg-purple-50/70 px-1.5 py-0.5 rounded">
                                Dari Biro: {item.biroNama}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-sm">
                            <span
                              className="font-bold text-gray-900 truncate w-20 sm:w-24 shrink-0"
                              title={item.clientName}
                            >
                              {item.clientName}
                            </span>
                            <span className="text-gray-300 shrink-0 select-none">|</span>
                            <span
                              className="text-gray-600 font-medium text-xs sm:text-sm truncate"
                              title={item.namaLayanan}
                            >
                              {item.namaLayanan}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-gray-400 mt-0.5">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" className="h-3.5 w-3.5 shrink-0">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                            </svg>
                            <span className="truncate">{item.orderDate}</span>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0">
                          {item.status === "Lunas" ? (
                            <AdminStatusBadge variant="success" className="w-28">Lunas</AdminStatusBadge>
                          ) : item.status === "Refunded" ? (
                            <AdminStatusBadge variant="neutral" className="w-28">Refunded</AdminStatusBadge>
                          ) : item.status === "Gagal" ? (
                            <AdminStatusBadge variant="danger" className="w-28">Gagal</AdminStatusBadge>
                          ) : (
                            <AdminStatusBadge variant="warning" className="w-28">Menunggu</AdminStatusBadge>
                          )}
                          <span className="text-sm sm:text-base font-extrabold text-gray-900 mt-1">
                            Rp. {item.totalBayar.toLocaleString("id-ID")}
                          </span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* ════ Kolom Kanan: Detail Transaksi / Invoice ════ */}
            <div
              ref={detailCardRef}
              className="lg:col-span-5 flex flex-col rounded-3xl border border-gray-200/90 bg-white overflow-hidden shadow-[0_2px_15px_rgba(0,0,0,0.03)] lg:sticky lg:top-6 self-start"
            >
              <div className="bg-[#EFE8F3] px-5 py-3.5 border-b border-purple-100 min-h-[58px] flex items-center justify-between shrink-0">
                <h3 className="text-base font-bold text-[#561269]">Detail Transaksi</h3>
                <span className="text-[11px] font-bold text-[#561269] bg-white/70 px-2.5 py-0.5 rounded-full border border-purple-200">
                  Invoice
                </span>
              </div>

              {activeDetailItem ? (
                <div className="p-6 flex flex-col gap-4">
                  {/* Order Info */}
                  <div className="flex flex-col items-center text-center gap-1.5">
                    <div className="flex flex-col items-center">
                      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">
                        ID Tiket
                      </span>
                      <span className="text-xl sm:text-2xl font-extrabold text-[#561269] tracking-tight mt-0.5 font-mono">
                        {activeDetailItem.kodePesanan}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <span className="font-semibold text-gray-400">Order ID:</span>
                      <span className="font-mono font-bold text-gray-800">{activeDetailItem.kodeTransaksi}</span>
                    </div>
                    <span className="text-[11px] text-gray-400 mt-0.5">{activeDetailItem.orderDate}</span>
                  </div>

                  <div className="h-[1px] w-full bg-gray-100" />

                  {/* Klien */}
                  <div>
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Informasi Klien</h4>
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFE58F] text-base font-extrabold text-[#874D00]">
                        {activeDetailItem.clientName.charAt(0)}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-gray-900">{activeDetailItem.clientName}</span>
                        {activeDetailItem.clientEmail && activeDetailItem.clientEmail !== "–" && (
                          <span className="text-xs text-gray-500">{activeDetailItem.clientEmail}</span>
                        )}
                        <span className="text-xs text-gray-500">{activeDetailItem.clientPhone}</span>
                        {activeDetailItem.biroNama && (
                          <span className="text-xs font-medium text-purple-700 mt-1">
                            Dari Biro: {activeDetailItem.biroNama}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="h-[1px] w-full bg-gray-100" />

                  {/* Layanan */}
                  <div>
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Rincian Layanan</h4>
                    <div className="flex flex-col gap-1 text-xs">
                      <p className="text-sm font-bold text-gray-900">{activeDetailItem.namaLayanan}</p>
                      {activeDetailItem.psikologOrFasilitator && (
                        <p className="text-gray-600">
                          {activeDetailItem.jenisLayanan === "psikotes"
                            ? "Kategori: "
                            : activeDetailItem.jenisLayanan === "event"
                              ? "Pemateri: "
                              : "Psikolog/Fasilitator: "}
                          <span className="font-semibold text-gray-800">{activeDetailItem.psikologOrFasilitator}</span>
                        </p>
                      )}
                      <p className="text-gray-500 mt-0.5">
                        {activeDetailItem.jenisLayanan === "psikotes" ? "Akses/Status: " : "Jadwal: "}
                        {activeDetailItem.jadwal}
                      </p>
                      {activeDetailItem.jenisLayanan === "psikotes" && (
                        <p className="text-gray-500">
                          Masa Berlaku: <span className="font-semibold text-gray-800">3 Bulan</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Biaya */}
                  <div className="rounded-2xl bg-gray-50 p-4 flex flex-col gap-2 text-xs">
                    {activeDetailItem.hargaDasar != null ? (
                      <>
                        <div className="flex justify-between text-gray-600">
                          <span>Harga Sesi</span>
                          <span className="font-medium text-gray-800">Rp. {activeDetailItem.hargaDasar.toLocaleString("id-ID")}</span>
                        </div>
                        {activeDetailItem.komisiBiro != null && activeDetailItem.komisiBiro > 0 && (
                          <div className="flex justify-between text-gray-600">
                            <span>Komisi Biro</span>
                            <span className="font-medium text-gray-800">Rp. {activeDetailItem.komisiBiro.toLocaleString("id-ID")}</span>
                          </div>
                        )}
                        {activeDetailItem.biayaLayanan > 0 && (
                          <div className="flex justify-between text-gray-600">
                            <span>Biaya Layanan</span>
                            <span className="font-medium text-gray-800">Rp. {activeDetailItem.biayaLayanan.toLocaleString("id-ID")}</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between text-gray-600">
                          <span>Subtotal</span>
                          <span className="font-medium text-gray-800">Rp. {activeDetailItem.subtotal.toLocaleString("id-ID")}</span>
                        </div>
                        {activeDetailItem.biayaLayanan > 0 && (
                          <div className="flex justify-between text-gray-600">
                            <span>Biaya Layanan</span>
                            <span className="font-medium text-gray-800">Rp. {activeDetailItem.biayaLayanan.toLocaleString("id-ID")}</span>
                          </div>
                        )}
                      </>
                    )}
                    <div className="h-[1px] w-full bg-gray-200 my-1" />
                    <div className="flex justify-between text-sm font-extrabold text-gray-900">
                      <span>Total Bayar</span>
                      <span className="text-[#561269]">Rp. {activeDetailItem.totalBayar.toLocaleString("id-ID")}</span>
                    </div>
                  </div>

                  <div className="h-[1px] w-full bg-gray-100" />

                  {/* Metode Pembayaran */}
                  <div>
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Metode Pembayaran</h4>
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-[#561269]">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-4 w-4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" />
                        </svg>
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-gray-900">{activeDetailItem.metodePembayaran}</span>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">
                      Dibayar pada: {activeDetailItem.waktuPembayaran || activeDetailItem.orderDate}
                    </p>
                  </div>

                  {/* ── KETERANGAN STATUS REFUND (TEKS BIASA) ── */}
                  {activeDetailItem.isRefunded && (
                    <div className="pt-3 pb-1 border-t border-gray-100 flex flex-col gap-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-red-600 uppercase tracking-wide">
                          Status: Transaksi Di-Refund
                        </span>
                        <span className="font-bold text-red-600">
                          Rp. {(activeDetailItem.refundAmount ?? activeDetailItem.nominalDikembalikan ?? 0).toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-gray-500 text-[11px]">
                        <span>Waktu Refund:</span>
                        <span className="font-medium text-gray-700">{activeDetailItem.refundAt || "-"}</span>
                      </div>
                      <div className="text-[11px] text-gray-600 leading-relaxed">
                        <span className="text-gray-500 font-medium">Alasan / Catatan Refund: </span>
                        <span className="text-red-700 font-medium">{activeDetailItem.refundReason || "Tidak ada alasan spesifik"}</span>
                      </div>
                    </div>
                  )}

                  {/* ── KETERANGAN STATUS MENUNGGU PEMBAYARAN ── */}
                  {activeDetailItem.status === "Menunggu Pembayaran" && (
                    <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/70 text-xs text-amber-800 flex flex-col gap-1.5">
                      <div className="font-bold flex items-center gap-1.5 text-amber-900">
                        <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Menunggu Pembayaran dari Klien</span>
                      </div>
                      <p className="text-[11px] text-amber-700/90 leading-relaxed">
                        Transaksi ini tercatat dalam sistem dan sedang menunggu konfirmasi pembayaran. Admin dapat mengirim pesan invoice atau instruksi pembayaran via WhatsApp ke klien.
                      </p>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex flex-col gap-2.5 mt-1">
                    {/* Invoice WA */}
                    <button
                      type="button"
                      onClick={() => handleSendInvoice(activeDetailItem)}
                      className="w-full rounded-full border-2 border-[#25D366] bg-transparent hover:bg-[#25D366]/10 px-4 py-3 text-xs sm:text-sm font-bold text-[#25D366] transition-all flex items-center justify-center gap-2 active:scale-98"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.668-.699c.969.54 1.769.88 2.792.88 3.182 0 5.77-2.587 5.77-5.766.001-3.187-2.575-5.766-5.77-5.766zm3.393 8.307c-.144.405-.837.774-1.17.824-.312.045-.694.074-2.18-.544-1.897-.789-3.125-2.73-3.22-2.856-.095-.126-.768-1.021-.768-1.947 0-.925.485-1.38.658-1.57.172-.19.376-.238.502-.238.125 0 .251.002.36.008.117.006.275-.045.43.328.16.386.544 1.332.593 1.43.049.098.082.213.016.342-.066.13-.099.21-.197.324-.099.115-.207.257-.297.345-.102.099-.208.207-.09.41.118.203.526.868 1.13 1.405.779.692 1.435.906 1.639 1.007.204.099.324.086.444-.051.121-.137.518-.602.656-.809.138-.207.276-.172.464-.103.189.069 1.201.566 1.408.669.207.103.345.155.394.241.049.086.049.502-.095.907z" />
                      </svg>
                      Kirim Invoice ke WA
                    </button>

                    {/* Refund button - only for PAID transactions on refundable services (Konseling & Asesmen Offline) */}
                    {activeDetailItem.canRefund && (
                      <button
                        type="button"
                        onClick={() => setTransaksiToRefund(activeDetailItem._raw)}
                        className="w-full rounded-full border-2 border-amber-400 bg-transparent hover:bg-amber-50 px-4 py-3 text-xs sm:text-sm font-bold text-amber-600 transition-all flex items-center justify-center gap-2 active:scale-98"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Proses Refund Transaksi
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-gray-400 text-sm flex-1 flex items-center justify-center">
                  Pilih transaksi untuk melihat detail.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Modal Refund ── */}
      <ModalRefundTransaksi
        transaksi={transaksiToRefund}
        onClose={() => setTransaksiToRefund(null)}
        onConfirm={handleRefund}
      />

      {/* ── Toast ── */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-2xl border animate-in slide-in-from-bottom-5 ${toast.type === "success" ? "bg-gray-900 border-gray-700" : "bg-red-900 border-red-700"
          }`}>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
