"use client"

import { useState, useEffect, useRef } from "react"
import {
  Users,
  CheckCircle,
  Clock,
  Search,
  CreditCard,
  Check,
  CheckCheck,
  ChevronRight,
  AlertCircle,
  X
} from "lucide-react"
import { transaksiService } from "@/services/transaksi.service"

interface RekapItem {
  id: string
  idTransaksi: string
  kodeTransaksi?: string
  tanggal: string
  layanan: string
  namaKlien: string
  totalTransaksi: number
  bagianPsikolog: number
  alasan: string
  status: "BELUM_DICAIRKAN" | "BERHASIL"
  tanggalDibayarkan?: string
  dibayarkanOleh?: string
  catatanPembayaran?: string
}

interface PsikologRekap {
  idPsikolog: string
  namaPsikolog: string
  rekeningBank: string
  jumlahSesi: number
  totalPendapatan: number
  totalBagianPsikolog: number
  totalBelumDibayarkan: number
  totalSudahDibayarkan: number
  status: "BELUM_DICAIRKAN" | "BERHASIL"
  items: RekapItem[]
}

interface BiroRekapItem {
  id: string
  kodeTransaksi?: string
  tanggal: string
  layanan: string
  namaKlien: string
  totalTransaksi: number
  komisiBiro: number
  status: "BELUM_DICAIRKAN" | "BERHASIL"
}

interface BiroRekap {
  idBiro: string
  namaBiro: string
  jumlahKlien: number
  jumlahTransaksi: number
  totalPendapatan: number
  totalKomisiBiro: number
  totalBelumDibayarkan: number
  totalSudahDibayarkan: number
  status: "BELUM_DICAIRKAN" | "BERHASIL"
  items: BiroRekapItem[]
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]

const currentYear = new Date().getFullYear()
const currentMonthIndex = new Date().getMonth() + 1 // 1-12
const monthOptions = Array.from({ length: currentMonthIndex }, (_, i) => {
  const m = String(i + 1).padStart(2, "0")
  return `${currentYear}-${m}`
}).reverse()

function getMonthLabel(ym: string) {
  const [, m] = ym.split("-")
  return `${MONTH_NAMES[parseInt(m, 10) - 1]} ${currentYear}`
}

export default function AdminPembagianClient() {
  const now = new Date()
  const defaultYm = `${currentYear}-${String(now.getMonth() + 1).padStart(2, "0")}`

  const [activeTab, setActiveTab] = useState<"psikolog" | "biro">("psikolog")
  const [data, setData] = useState<PsikologRekap[]>([])
  const [biroData, setBiroData] = useState<BiroRekap[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [selectedMonth, setSelectedMonth] = useState(defaultYm)
  const [selectedDate, setSelectedDate] = useState("")
  const [statusCardFilter, setStatusCardFilter] = useState<"semua" | "belum" | "sudah">("semua")
  const [selectedPsikologId, setSelectedPsikologId] = useState<string>("")
  const [selectedBiroId, setSelectedBiroId] = useState<string>("")

  // Selection ala SMS HP
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([])
  const [toast, setToast] = useState<{ message: string; type: "success" | "danger" } | null>(null)

  const dateInputRef = useRef<HTMLInputElement>(null)

  const showToast = (message: string, type: "success" | "danger" = "success") => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const handleExportCsv = () => {
    const periodLabel = selectedDate || selectedMonth || String(currentYear)

    if (activeTab === "biro") {
      if (displayedBiroList.length === 0) {
        showToast("Tidak ada data rekap biro untuk diexport", "danger")
        return
      }
      const headers = [
        "Nama Biro",
        "Jumlah Klien",
        "Jumlah Transaksi",
        "Total Harga Layanan",
        "Total Komisi Biro",
        "Belum Dibayarkan",
        "Sudah Dibayarkan",
        "Status",
      ]
      const rows = displayedBiroList.map((b) => [
        `"${(b.namaBiro || "").replace(/"/g, '""')}"`,
        b.jumlahKlien,
        b.jumlahTransaksi,
        b.totalPendapatan,
        b.totalKomisiBiro,
        b.totalBelumDibayarkan,
        b.totalSudahDibayarkan,
        `"${b.status === "BERHASIL" ? "Sudah Dibayarkan" : "Belum Dicairkan"}"`,
      ])
      const csvContent = "\uFEFF" + "sep=;\n" + [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n")
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.setAttribute("download", `rekap-pembagian-biro-${periodLabel}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      showToast("Rekap pembagian biro berhasil diexport ke CSV", "success")
      return
    }

    if (displayedPsikologList.length === 0) {
      showToast("Tidak ada data untuk diexport", "danger")
      return
    }
    const headers = [
      "Nama Psikolog",
      "Rekening Bank",
      "Jumlah Sesi",
      "Total Bagian Psikolog",
      "Belum Dibayarkan",
      "Sudah Dibayarkan",
      "Status",
    ]
    const sortedList = [...displayedPsikologList].sort((a, b) =>
      (a.namaPsikolog || "").localeCompare(b.namaPsikolog || "", "id-ID", { sensitivity: "base" })
    )
    const rows = sortedList.map((p) => [
      `"${(p.namaPsikolog || "").replace(/"/g, '""')}"`,
      `"${(p.rekeningBank || "-").replace(/"/g, '""')}"`,
      p.jumlahSesi,
      p.totalBagianPsikolog,
      p.totalBelumDibayarkan,
      p.totalSudahDibayarkan,
      `"${p.status === "BERHASIL" ? "Sudah Dibayarkan" : "Belum Dicairkan"}"`,
    ])
    // Gunakan semicolon (;) agar otomatis terpisah rapi per kolom di Excel locale Indonesia
    const csvContent = "\uFEFF" + "sep=;\n" + [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.setAttribute("download", `rekap-pembagian-psikolog-${periodLabel}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    showToast("Rekap pembagian berhasil diexport ke CSV", "success")
  }

  const loadBiroData = async () => {
    try {
      setIsLoading(true)
      const res = await transaksiService.getAllAdmin({ all: true })
      const rawList = Array.isArray(res?.data) ? res.data : []

      const parsedMonth = selectedMonth && !selectedDate ? parseInt(selectedMonth.split("-")[1], 10) : undefined
      const parsedYear = selectedMonth && !selectedDate ? parseInt(selectedMonth.split("-")[0], 10) : !selectedDate ? currentYear : undefined

      const biroMap = new Map<string, {
        rekap: BiroRekap
        clientKeys: Set<string>
      }>()

      for (const raw of rawList) {
        if ((raw.status_pembayaran || "").toUpperCase() !== "PAID") continue

        const biroObj =
          raw.biro_tenant ||
          raw.client?.biro ||
          raw.booking_psikotes?.client?.biro ||
          raw.booking_event?.client?.biro ||
          null

        const biroId =
          raw.id_biro_tenant ||
          biroObj?.id ||
          raw.client?.id_biro ||
          null

        if (!biroId) continue

        const createdAt = raw.tanggal_bayar
          ? new Date(raw.tanggal_bayar)
          : raw.waktu_pembayaran
          ? new Date(raw.waktu_pembayaran)
          : new Date(raw.createdAt)
        if (isNaN(createdAt.getTime())) continue

        if (selectedDate) {
          const y = createdAt.getFullYear()
          const m = String(createdAt.getMonth() + 1).padStart(2, "0")
          const d = String(createdAt.getDate()).padStart(2, "0")
          if (`${y}-${m}-${d}` !== selectedDate) continue
        } else {
          if (parsedYear && createdAt.getFullYear() !== parsedYear) continue
          if (parsedMonth && createdAt.getMonth() + 1 !== parsedMonth) continue
        }

        const biroName = biroObj?.nama_biro || "Biro Mitra"
        const clientObj = raw.client || raw.booking_psikotes?.client || raw.booking_event?.client || {}
        const clientName = clientObj?.nama || raw.booking_konsultasi?.client?.nama || "Klien Biro"
        const clientKey = clientObj?.id || `${clientName.toLowerCase()}-${clientObj?.no_telepon || ""}`

        const layananName =
          raw.booking_konsultasi?.layanan?.nama ||
          raw.booking_psikotes?.paket?.nama ||
          raw.booking_event?.event?.judul ||
          raw.tipe_transaksi ||
          "Layanan Biro"

        const totalTransaksi = Number(raw.total || raw.subtotal || raw.harga_dasar || 0)
        const komisiBiro = Number(raw.komisi_biro || 0)

        if (!biroMap.has(biroId)) {
          biroMap.set(biroId, {
            rekap: {
              idBiro: biroId,
              namaBiro: biroName,
              jumlahKlien: 0,
              jumlahTransaksi: 0,
              totalPendapatan: 0,
              totalKomisiBiro: 0,
              totalBelumDibayarkan: 0,
              totalSudahDibayarkan: 0,
              status: "BELUM_DICAIRKAN",
              items: [],
            },
            clientKeys: new Set<string>(),
          })
        }

        const entry = biroMap.get(biroId)!
        entry.clientKeys.add(clientKey)
        entry.rekap.jumlahKlien = entry.clientKeys.size
        entry.rekap.jumlahTransaksi += 1
        entry.rekap.totalPendapatan += totalTransaksi
        entry.rekap.totalKomisiBiro += komisiBiro
        entry.rekap.totalBelumDibayarkan += komisiBiro

        entry.rekap.items.push({
          id: raw.id,
          kodeTransaksi: raw.kode_transaksi,
          tanggal: createdAt.toISOString(),
          layanan: layananName,
          namaKlien: clientName,
          totalTransaksi,
          komisiBiro,
          status: "BELUM_DICAIRKAN",
        })
      }

      const list = Array.from(biroMap.values())
        .map((e) => ({
          ...e.rekap,
          items: [...e.rekap.items].sort(
            (a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()
          ),
        }))
        .sort((a, b) => a.namaBiro.localeCompare(b.namaBiro, "id-ID", { sensitivity: "base" }))
      setBiroData(list)
      if (list.length > 0) {
        if (!list.some((b) => b.idBiro === selectedBiroId)) {
          setSelectedBiroId(list[0].idBiro)
        }
      } else {
        setSelectedBiroId("")
      }
    } catch (err: any) {
      console.error("Gagal memuat data rekap biro:", err)
      setBiroData([])
      setSelectedBiroId("")
      showToast(err?.response?.data?.message || "Gagal memuat data biro dari server", "danger")
    } finally {
      setIsLoading(false)
    }
  }

  const loadData = async () => {
    try {
      setIsLoading(true)
      const parsedMonth = selectedMonth && !selectedDate ? parseInt(selectedMonth.split("-")[1], 10) : undefined
      const parsedYear = selectedMonth && !selectedDate ? parseInt(selectedMonth.split("-")[0], 10) : !selectedDate ? currentYear : undefined

      const res = await transaksiService.getRekapPembagian({
        search: search.trim() || undefined,
        bulan: parsedMonth,
        tahun: parsedYear,
        tanggal: selectedDate || undefined,
      })

      if (res?.data) {
        setData(res.data)
        if (res.data.length > 0) {
          if (!res.data.some((p: any) => p.idPsikolog === selectedPsikologId)) {
            setSelectedPsikologId(res.data[0].idPsikolog)
          }
        } else {
          setSelectedPsikologId("")
        }
      } else {
        setData([])
        setSelectedPsikologId("")
      }
    } catch (err: any) {
      console.error("Gagal memuat data rekap pembagian:", err)
      setData([])
      setSelectedPsikologId("")
      showToast(err?.response?.data?.message || "Gagal memuat data dari server", "danger")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === "biro") {
      loadBiroData()
    } else {
      loadData()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, selectedDate, activeTab])

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(val)

  // Hitung jumlah sesi / transaksi (tanpa nominal)
  const totalSesiBelum =
    activeTab === "biro"
      ? biroData.reduce(
          (acc, curr) => acc + curr.items.filter((it) => it.status === "BELUM_DICAIRKAN").length,
          0
        )
      : data.reduce(
          (acc, curr) => acc + curr.items.filter((it) => it.status === "BELUM_DICAIRKAN").length,
          0
        )
  const totalSesiSudah =
    activeTab === "biro"
      ? biroData.reduce(
          (acc, curr) => acc + curr.items.filter((it) => it.status === "BERHASIL").length,
          0
        )
      : data.reduce(
          (acc, curr) => acc + curr.items.filter((it) => it.status === "BERHASIL").length,
          0
        )

  // Filter realtime berdasarkan nama psikolog (live search tiap ketikan/hapus) & filter status card
  const displayedPsikologList = data.filter((p) => {
    const query = search.trim().toLowerCase()
    const matchName = query ? p.namaPsikolog.toLowerCase().includes(query) : true
    if (!matchName) return false

    if (statusCardFilter === "belum") return p.totalBelumDibayarkan > 0
    if (statusCardFilter === "sudah") return p.totalBelumDibayarkan === 0 && p.jumlahSesi > 0
    return true
  })

  // Filter realtime daftar Biro Mitra
  const displayedBiroList = biroData.filter((b) => {
    const query = search.trim().toLowerCase()
    const matchName = query ? b.namaBiro.toLowerCase().includes(query) : true
    if (!matchName) return false

    if (statusCardFilter === "belum") return b.totalBelumDibayarkan > 0
    if (statusCardFilter === "sudah") return b.totalBelumDibayarkan === 0 && b.jumlahTransaksi > 0
    return true
  })

  // Sinkronisasi otomatis psikolog aktif jika list hasil filter berubah
  useEffect(() => {
    if (displayedPsikologList.length > 0) {
      if (!displayedPsikologList.some((p) => p.idPsikolog === selectedPsikologId)) {
        setSelectedPsikologId(displayedPsikologList[0].idPsikolog)
      }
    }
  }, [search, statusCardFilter, displayedPsikologList, selectedPsikologId])

  useEffect(() => {
    if (displayedBiroList.length > 0) {
      if (!displayedBiroList.some((b) => b.idBiro === selectedBiroId)) {
        setSelectedBiroId(displayedBiroList[0].idBiro)
      }
    }
  }, [search, statusCardFilter, displayedBiroList, selectedBiroId])

  const selectedPsikolog =
    displayedPsikologList.find((p) => p.idPsikolog === selectedPsikologId) ||
    displayedPsikologList[0] ||
    null

  const selectedBiro =
    displayedBiroList.find((b) => b.idBiro === selectedBiroId) ||
    displayedBiroList[0] ||
    null

  // Toggle item per sesi
  const toggleSelectItem = (itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    )
  }

  // Pilih semua yang belum dibayar
  const handleSelectAllUnpaid = () => {
    if (!selectedPsikolog) return
    const unpaidIds = selectedPsikolog.items
      .filter((it) => it.status === "BELUM_DICAIRKAN")
      .map((it) => it.id)
    const allSelected = unpaidIds.every((id) => selectedItemIds.includes(id))
    if (allSelected) {
      setSelectedItemIds((prev) => prev.filter((id) => !unpaidIds.includes(id)))
    } else {
      setSelectedItemIds((prev) => Array.from(new Set([...prev, ...unpaidIds])))
    }
  }

  // 1-klik: Tandai 1 Sesi Selesai (tanpa popup modal)
  const handleMarkOneItemDone = async (psikologId: string, itemId: string) => {
    try {
      await transaksiService.markPembagianDibayarkan({
        idPembagian: itemId,
        dibayarkanOleh: "Direktur",
        tanggalDibayarkan: new Date().toISOString(),
      })
      showToast("Sesi berhasil ditandai selesai dibayar!", "success")
      await loadData()
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal menandai pembayaran", "danger")
    }
    setSelectedItemIds((prev) => prev.filter((id) => id !== itemId))
  }

  // 1-klik: Tandai 1 Transaksi Biro Selesai
  const handleMarkOneBiroItemDone = async (itemId: string) => {
    try {
      await transaksiService.markPembagianDibayarkan({
        idPembagian: itemId,
        dibayarkanOleh: "Direktur",
        tanggalDibayarkan: new Date().toISOString(),
      })
      showToast("Transaksi biro berhasil ditandai selesai dibayar!", "success")
      await loadBiroData()
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal menandai pembayaran", "danger")
    }
  }

  // 1-klik: Tandai Semua Transaksi Biro Selesai
  const handleMarkAllBiroDone = async () => {
    if (!selectedBiro) return
    const unpaidItems = selectedBiro.items.filter((it) => it.status !== "BERHASIL")
    if (unpaidItems.length === 0) return

    try {
      for (const it of unpaidItems) {
        await transaksiService.markPembagianDibayarkan({
          idPembagian: it.id,
          dibayarkanOleh: "Direktur",
          tanggalDibayarkan: new Date().toISOString(),
        })
      }
      showToast(`${unpaidItems.length} transaksi biro ditandai selesai dibayar!`, "success")
      await loadBiroData()
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal menandai semua pembayaran", "danger")
    }
  }

  // 1-klik: Tandai yang dicentang selesai (ala SMS HP)
  const handleMarkSelectedDone = async () => {
    if (selectedItemIds.length === 0 || !selectedPsikolog) return

    try {
      for (const itemId of selectedItemIds) {
        await transaksiService.markPembagianDibayarkan({
          idPembagian: itemId,
          dibayarkanOleh: "Direktur",
          tanggalDibayarkan: new Date().toISOString(),
        })
      }
      showToast(`${selectedItemIds.length} sesi terpilih selesai dibayar!`, "success")
      await loadData()
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal memproses beberapa pembayaran", "danger")
    }
    setSelectedItemIds([])
  }

  // 1-klik: Tandai semua sesi psikolog ini selesai
  const handleMarkAllDone = async (psikologId: string) => {
    try {
      await transaksiService.markPembagianDibayarkan({
        idPsikolog: psikologId,
        dibayarkanOleh: "Direktur",
        tanggalDibayarkan: new Date().toISOString(),
      })
      showToast("Semua sesi psikolog ini telah selesai dibayar!", "success")
      await loadData()
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal memproses pembayaran seluruh sesi", "danger")
    }
    setSelectedItemIds([])
  }

  return (
    <div className="flex flex-col gap-6 font-poppins pb-16">
      {/* ── Top Bar Filter Periode Rentang Waktu (Persis Tampilan Transaksi) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-3xl border border-gray-200/90 shadow-[0_2px_15px_rgba(0,0,0,0.03)]">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-gray-900">Pilih Periode Pembagian</h3>
          <p className="text-xs text-gray-500">
            Transaksi tahun {currentYear} • Riwayat tahun sebelumnya otomatis terhapus
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Dropdown Bulan */}
          <div className="relative">
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value)
                setSelectedDate("")
              }}
              className="rounded-xl border border-gray-200 bg-white py-2.5 pl-3.5 pr-9 text-xs sm:text-sm font-semibold text-gray-700 hover:border-[#561269] focus:outline-none focus:ring-1 focus:ring-[#561269] transition cursor-pointer appearance-none shadow-sm"
            >
              <option value="">Semua Bulan ({currentYear})</option>
              {monthOptions.map((ym) => (
                <option key={ym} value={ym}>
                  {getMonthLabel(ym)}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-4 w-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
              </svg>
            </div>
          </div>

          {/* Kalender Tanggal Spesifik */}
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

          {/* Tombol Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={
              isLoading ||
              (activeTab === "biro" ? displayedBiroList.length === 0 : displayedPsikologList.length === 0)
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#561269] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#561269] hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-sm"
            title={activeTab === "biro" ? "Export rekap komisi biro ke CSV" : "Export rekap pembagian ke CSV"}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-4 w-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* ── Summary Cards (Hanya Sesi, Tanpa Nominal) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setStatusCardFilter((prev) => (prev === "belum" ? "semua" : "belum"))}
          className={`text-left p-5 rounded-3xl border transition cursor-pointer flex items-center justify-between ${
            statusCardFilter === "belum"
              ? "bg-amber-50/90 border-amber-300 ring-2 ring-amber-400/30"
              : "bg-white border-gray-200/90 shadow-sm hover:border-amber-200"
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-500">Belum Dibayarkan</span>
              {statusCardFilter === "belum" && (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.2 rounded-full">
                  Aktif
                </span>
              )}
            </div>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">
              {totalSesiBelum}{" "}
              <span className="text-sm font-semibold text-amber-700/70">
                {activeTab === "biro" ? "Transaksi" : "Sesi"}
              </span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusCardFilter((prev) => (prev === "sudah" ? "semua" : "sudah"))}
          className={`text-left p-5 rounded-3xl border transition cursor-pointer flex items-center justify-between ${
            statusCardFilter === "sudah"
              ? "bg-emerald-50/90 border-emerald-300 ring-2 ring-emerald-400/30"
              : "bg-white border-gray-200/90 shadow-sm hover:border-emerald-200"
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-500">Sudah Dibayar</span>
              {statusCardFilter === "sudah" && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.2 rounded-full">
                  Aktif
                </span>
              )}
            </div>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">
              {totalSesiSudah}{" "}
              <span className="text-sm font-semibold text-emerald-700/70">
                {activeTab === "biro" ? "Transaksi" : "Sesi"}
              </span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* ── Search Bar Simpel + Sakelar Psikolog | Biro Mitra ── */}
      <div className="bg-white p-4 rounded-3xl border border-gray-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={activeTab === "biro" ? "Cari nama biro..." : "Cari nama psikolog..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-9 py-2 text-xs rounded-2xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] text-gray-800"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition p-0.5 rounded-full hover:bg-gray-100 cursor-pointer"
              title="Hapus pencarian"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          {statusCardFilter !== "semua" && (
            <button
              type="button"
              onClick={() => setStatusCardFilter("semua")}
              className="text-xs text-[#561269] hover:underline font-semibold cursor-pointer"
            >
              Tampilkan Semua ({activeTab === "biro" ? biroData.length : data.length})
            </button>
          )}

          {/* Sakelar Penerima Komisi: Psikolog | Biro Mitra */}
          <div className="inline-flex items-center rounded-2xl bg-gray-100 p-1 border border-gray-200/70">
            <button
              type="button"
              onClick={() => {
                setActiveTab("psikolog")
                setSearch("")
                setStatusCardFilter("semua")
                setSelectedItemIds([])
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "psikolog"
                  ? "bg-white text-[#561269] shadow-xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Psikolog
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("biro")
                setSearch("")
                setStatusCardFilter("semua")
                setSelectedItemIds([])
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "biro"
                  ? "bg-white text-[#561269] shadow-xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Biro Mitra
            </button>
          </div>
        </div>
      </div>

      {/* ── Main 2 Kolom Layout (Persis Holder & Header Awal) ── */}
      {activeTab === "biro" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Kolom Kiri: Daftar Rekap Per Biro */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-200/90 shadow-sm overflow-hidden flex flex-col">
            <div className="bg-[#EFE8F3] px-5 py-3.5 border-b border-purple-100 flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-bold text-[#561269]">Daftar Rekap Per Biro</h2>
              <span className="text-[11px] font-bold text-[#561269] bg-white/80 px-2.5 py-0.5 rounded-full border border-purple-200">
                {displayedBiroList.length} Biro
              </span>
            </div>

            {isLoading ? (
              <div className="p-12 text-center text-gray-400 text-xs flex flex-col items-center justify-center gap-2">
                <div className="w-6 h-6 border-2 border-[#561269] border-t-transparent rounded-full animate-spin" />
                <span>Memuat data rekap biro...</span>
              </div>
            ) : displayedBiroList.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-xs">
                Tidak ada data pembagian komisi biro yang ditemukan.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 max-h-[540px] overflow-y-auto overflow-x-auto admin-table-scrollbar">
                {displayedBiroList.map((b) => {
                  const isSelected = selectedBiro?.idBiro === b.idBiro
                  return (
                    <div
                      key={b.idBiro}
                      onClick={() => setSelectedBiroId(b.idBiro)}
                      className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 cursor-pointer transition ${
                        isSelected ? "bg-purple-50/70 border-l-[4px] !border-l-[#561269]" : "hover:bg-gray-50/80"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-purple-100 text-[#561269] flex items-center justify-center font-bold text-sm shrink-0">
                          {b.namaBiro.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                            {b.namaBiro}
                          </h3>
                          <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                            {b.jumlahKlien} klien • {b.jumlahTransaksi} transaksi
                          </p>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-end justify-between sm:justify-center gap-1 shrink-0">
                        <span className="text-xs sm:text-sm font-extrabold text-[#561269]">
                          {formatRupiah(b.totalPendapatan)}
                        </span>
                        <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full">
                          Total Nilai Layanan
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Kolom Kanan: Rincian Transaksi Klien Biro */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-200/90 shadow-sm overflow-hidden flex flex-col lg:sticky lg:top-6">
            <div className="bg-[#EFE8F3] px-5 py-3.5 border-b border-purple-100 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#561269] whitespace-nowrap">Rincian Transaksi Klien Biro</h3>
                {selectedBiro && (
                  <span className="text-[11px] font-bold text-[#561269] bg-white/80 px-2.5 py-0.5 rounded-full border border-purple-200 whitespace-nowrap shrink-0">
                    {selectedBiro.items.length} Transaksi
                  </span>
                )}
              </div>

              {/* Tombol Tandai Semua Selesai di Header Paling Atas */}
              {selectedBiro && selectedBiro.items.some((it) => it.status !== "BERHASIL") && (
                <button
                  type="button"
                  onClick={handleMarkAllBiroDone}
                  className="px-3 py-1.5 rounded-full bg-[#561269] hover:bg-[#6b1a81] text-white text-[11px] font-bold transition shadow-xs cursor-pointer flex items-center gap-1 active:scale-95 shrink-0 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Tandai Semua Selesai</span>
                </button>
              )}
            </div>

            {selectedBiro ? (
              <div className="p-5 flex flex-col gap-4">
                <div className="flex flex-col gap-1.5 pb-3 border-b border-gray-100">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-gray-900">{selectedBiro.namaBiro}</h4>
                    <span className="text-xs font-extrabold text-[#561269]">
                      Total Layanan: {formatRupiah(selectedBiro.totalPendapatan)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    Akumulasi {selectedBiro.jumlahKlien} klien • {selectedBiro.jumlahTransaksi} transaksi
                  </p>
                </div>

                <div className="divide-y divide-gray-100 max-h-[490px] overflow-y-auto pr-1 admin-table-scrollbar">
                  {selectedBiro.items.length === 0 ? (
                    <p className="text-center py-8 text-xs text-gray-400">
                      Tidak ada rincian transaksi biro pada periode ini.
                    </p>
                  ) : (
                    selectedBiro.items.map((it) => (
                      <div
                        key={it.id}
                        className="py-3 px-1 flex items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-gray-900 truncate" title={it.namaKlien}>
                            {it.namaKlien}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate mt-0.5" title={it.layanan}>
                            {new Date(it.tanggal).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            <span className="text-gray-300 mx-1">•</span>
                            {it.layanan}
                          </p>
                        </div>

                        <div className="flex items-center justify-end gap-2 shrink-0">
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="font-extrabold text-[#561269] text-xs whitespace-nowrap">
                              {formatRupiah(it.totalTransaksi)}
                            </span>
                            <span className="text-[10px] text-gray-400 whitespace-nowrap">Harga Layanan</span>
                          </div>

                          {it.status === "BERHASIL" ? (
                            <span className="font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px] whitespace-nowrap">
                              <CheckCircle className="w-3 h-3 shrink-0" /> Selesai
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleMarkOneBiroItemDone(it.id)}
                              className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition shadow-xs cursor-pointer flex items-center gap-1 active:scale-95 whitespace-nowrap"
                            >
                              <Check className="w-3 h-3 shrink-0" />
                              <span>Selesai</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="p-12 text-center text-gray-400 text-xs">
                Pilih salah satu biro di samping untuk melihat rincian transaksi klien.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Tabel Ringkasan Per Psikolog (Holder Awal) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-200/90 shadow-sm overflow-hidden flex flex-col">
          <div className="bg-[#EFE8F3] px-5 py-3.5 border-b border-purple-100 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-[#561269]">Daftar Rekap Per Psikolog</h2>
            <span className="text-[11px] font-bold text-[#561269] bg-white/80 px-2.5 py-0.5 rounded-full border border-purple-200">
              {displayedPsikologList.length} Psikolog
            </span>
          </div>

          {isLoading ? (
            <div className="p-12 text-center text-gray-400 text-xs flex flex-col items-center justify-center gap-2">
              <div className="w-6 h-6 border-2 border-[#561269] border-t-transparent rounded-full animate-spin" />
              <span>Memuat data rekap...</span>
            </div>
          ) : displayedPsikologList.length === 0 ? (
            <div className="p-12 text-center text-gray-400 text-xs">
              Tidak ada data pembagian yang ditemukan.
            </div>
          ) : (
            <div className="divide-y divide-gray-100 max-h-[540px] overflow-y-auto overflow-x-auto admin-table-scrollbar">
              {displayedPsikologList.map((p) => {
                const isSelected = selectedPsikolog?.idPsikolog === p.idPsikolog
                return (
                  <div
                    key={p.idPsikolog}
                    onClick={() => {
                      setSelectedPsikologId(p.idPsikolog)
                      setSelectedItemIds([])
                    }}
                    className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 cursor-pointer transition ${
                      isSelected ? "bg-purple-50/70 border-l-[4px] !border-l-[#561269]" : "hover:bg-gray-50/80"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-purple-100 text-[#561269] flex items-center justify-center font-bold text-sm shrink-0">
                        {p.namaPsikolog.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                          {p.namaPsikolog}
                        </h3>
                        <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                          {p.rekeningBank}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {p.jumlahSesi} sesi konseling
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-end justify-between sm:justify-center gap-1 shrink-0">
                      <span className="text-xs sm:text-sm font-extrabold text-[#561269]">
                        {formatRupiah(p.totalBagianPsikolog)}
                      </span>
                      {p.totalBelumDibayarkan > 0 ? (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                          Belum: {formatRupiah(p.totalBelumDibayarkan)}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          Lunas Dibayarkan
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Kolom Kanan: Rincian Transaksi Sesi (Holder Awal dengan Header Ungu) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-200/90 shadow-sm overflow-hidden flex flex-col lg:sticky lg:top-6">
          <div className="bg-[#EFE8F3] px-5 py-3.5 border-b border-purple-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#561269] whitespace-nowrap">Rincian Transaksi Sesi</h3>
              {selectedPsikolog && (
                <span className="text-[11px] font-bold text-[#561269] bg-white/80 px-2.5 py-0.5 rounded-full border border-purple-200 whitespace-nowrap shrink-0">
                  {selectedPsikolog.items.length} Sesi
                </span>
              )}
            </div>

            {/* Tombol Tandai Semua Selesai di Header Paling Atas */}
            {selectedPsikolog && selectedPsikolog.totalBelumDibayarkan > 0 && (
              <button
                type="button"
                onClick={() => handleMarkAllDone(selectedPsikolog.idPsikolog)}
                className="px-3 py-1.5 rounded-full bg-[#561269] hover:bg-[#6b1a81] text-white text-[11px] font-bold transition shadow-xs cursor-pointer flex items-center gap-1 active:scale-95 shrink-0 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Tandai Semua Selesai</span>
              </button>
            )}
          </div>

          {selectedPsikolog ? (
            <div className="p-5 flex flex-col gap-4">
              {/* Info Header Psikolog Simpel (Teks Ringkas, Tanpa Kotak Bertingkat) */}
              <div className="flex flex-col gap-1.5 pb-3 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-gray-900">{selectedPsikolog.namaPsikolog}</h4>
                  <span className="text-xs font-extrabold text-[#561269]">
                    Total Bulan Ini: {formatRupiah(selectedPsikolog.totalBagianPsikolog)}
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  {selectedPsikolog.rekeningBank}
                </p>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-gray-500">
                    Belum Dibayar: <strong className="text-amber-600 font-bold">{formatRupiah(selectedPsikolog.totalBelumDibayarkan)}</strong>
                  </span>
                  <span className="text-gray-500">
                    Sudah Ditransfer: <strong className="text-emerald-600 font-bold">{formatRupiah(selectedPsikolog.totalSudahDibayarkan)}</strong>
                  </span>
                </div>
              </div>

              {/* List Sesi Bersih (Tanpa Kotak Checkbox, Cukup Tombol Hijau) */}
              <div className="divide-y divide-gray-100 max-h-[490px] overflow-y-auto pr-1 admin-table-scrollbar">
                {selectedPsikolog.items.length === 0 ? (
                  <p className="text-center py-8 text-xs text-gray-400">
                    Tidak ada rincian sesi pada periode ini.
                  </p>
                ) : (
                  selectedPsikolog.items.map((it) => (
                    <div
                      key={it.id}
                      className="py-3 px-1 flex items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-gray-900 truncate" title={it.namaKlien}>
                          {it.namaKlien}
                        </p>
                        <p className="text-[11px] text-gray-500 truncate mt-0.5" title={it.layanan}>
                          {new Date(it.tanggal).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}{" "}
                          <span className="text-gray-300 mx-1">•</span>
                          {it.layanan}
                        </p>
                      </div>

                      {/* Nominal & Tombol Sudah Dibayar 1-Klik */}
                      <div className="flex items-center justify-end gap-2 shrink-0">
                        <span className="font-extrabold text-[#561269] text-xs whitespace-nowrap">
                          {formatRupiah(it.bagianPsikolog)}
                        </span>

                        {it.status === "BERHASIL" ? (
                          <span className="font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px] whitespace-nowrap">
                            <CheckCircle className="w-3 h-3 shrink-0" /> Selesai
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMarkOneItemDone(selectedPsikolog.idPsikolog, it.id)}
                            className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition shadow-xs cursor-pointer flex items-center gap-1 active:scale-95 whitespace-nowrap"
                          >
                            <Check className="w-3 h-3 shrink-0" />
                            <span>Selesai</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-gray-400 text-xs">
              Pilih salah satu psikolog di samping untuk melihat rincian sesi.
            </div>
          )}
        </div>
      </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-2xl border animate-in slide-in-from-bottom-5 ${
            toast.type === "success" ? "bg-gray-900 border-gray-700" : "bg-red-900 border-red-700"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
