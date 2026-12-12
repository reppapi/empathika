"use client"

import { useState, useMemo, useEffect, useRef, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import { adminService } from "@/services/admin.service"
import { biroAdminService } from "@/services/biro.service"
import { bookingService } from "@/services/booking.service"
import {
  recordCancelledSession,
  getCancelledSessions,
  isSessionCancelled,
  canCancelSession,
  recordRescheduledSession,
  getRescheduledSessions,
  isSessionRescheduled,
  findOriginalRescheduledRecord,
  canRescheduleSession,
} from "@/features/konseling/utils/cancellationSync"
import {
  isAsesmenSession,
  isDifferentRescheduleClient,
  mergeRescheduleHistory,
} from "@/features/konseling/utils/scheduleSyncHelpers"

import {
  BookedAssessment,
  ClientSessionToday,
  ClientSessionStatus,
} from "@/features/konseling/types"
import {
  WEEK_VARIATIONS,
  parseTimeRangeMinutes,
  getMonday,
  formatDateKey,
  formatWhatsAppMessage,
  formatWhatsAppPsikologReminder,
} from "@/features/konseling/data/jadwalAdminData"

import { NewSessionData } from "@/features/dashboard/components/admin/ModalTambahSesi"
import { useAuthStore } from "@/store/authStore"

// In-memory cache agar data jadwal langsung muncul seketika (0 ms) saat admin berpindah antar-menu
let adminJadwalMemoryCache: {
  todaySessions: ClientSessionToday[]
  bookedSessions: BookedAssessment[]
  dateKey: string
} | null = null

export function useJadwalAdmin(options?: { isBiroContext?: boolean }) {
  const isBiroContext = options?.isBiroContext ?? false
  const { user } = useAuthStore()
  const router = useRouter()
  const searchParams = useSearchParams()

  const layananParam = searchParams ? (searchParams.get("layanan") || searchParams.get("filter")) : null
  const statusParam = searchParams ? searchParams.get("status") : null
  const dateParam = searchParams ? searchParams.get("date") : null

  const getInitialDate = () => {
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const parsed = new Date(dateParam + "T00:00:00")
      if (!isNaN(parsed.getTime())) return parsed
    }
    return new Date()
  }

  const getInitialTodaySessions = (): ClientSessionToday[] => {
    if (typeof window !== "undefined") {
      try {
        if (adminJadwalMemoryCache?.todaySessions?.length) {
          return adminJadwalMemoryCache.todaySessions
        }
        const saved = sessionStorage.getItem("empathika_admin_jadwal_cache")
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed.todaySessions) && parsed.todaySessions.length > 0) {
            return parsed.todaySessions
          }
        }
      } catch { }
    }
    return []
  }

  const getInitialBookedSessions = (): BookedAssessment[] => {
    if (typeof window !== "undefined") {
      try {
        if (adminJadwalMemoryCache?.bookedSessions?.length) {
          return adminJadwalMemoryCache.bookedSessions
        }
        const saved = sessionStorage.getItem("empathika_admin_jadwal_cache")
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed.bookedSessions) && parsed.bookedSessions.length > 0) {
            return parsed.bookedSessions
          }
        }
      } catch { }
    }
    return []
  }

  // ── 1. State & Refs ──
  const [date, setDate] = useState<Date | undefined>(getInitialDate)
  const [currentWeekMonday, setCurrentWeekMonday] = useState<Date>(() => getMonday(getInitialDate()))
  const [bookedSessions, setBookedSessions] = useState<BookedAssessment[]>(getInitialBookedSessions)
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState<string | null>(null)

  // State Sesi Klien Hari Ini (Murni dari Database dengan Dukungan Cache Instan)
  const [todaySessions, setTodaySessions] = useState<ClientSessionToday[]>(getInitialTodaySessions)
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      if (adminJadwalMemoryCache?.todaySessions?.length) return false
      try {
        const saved = sessionStorage.getItem("empathika_admin_jadwal_cache")
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed.todaySessions) && parsed.todaySessions.length > 0) {
            return false
          }
        }
      } catch { }
    }
    return true
  })
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null)
  const [selectedDetailSession, setSelectedDetailSession] = useState<ClientSessionToday | null>(null)
  const [sessionToCancel, setSessionToCancel] = useState<ClientSessionToday | null>(null)
  const [sessionToReschedule, setSessionToReschedule] = useState<ClientSessionToday | null>(null)
  const [actionToast, setActionToast] = useState<{ message: string; type: "success" | "danger" } | null>(null)

  // State Modal Tambah Sesi
  const [isModalOpen, setIsModalOpen] = useState(false)

  // State Filter Layanan, Status, & Tanggal
  const [selectedLayanan, setSelectedLayanan] = useState<string>(layananParam || "Semua Layanan")
  const [selectedStatus, setSelectedStatus] = useState<string>(statusParam || "semua")
  const [isLayananDropdownOpen, setIsLayananDropdownOpen] = useState(false)
  const dateInputRef = useRef<HTMLInputElement>(null)

  // Sinkronkan state saat URL query param berubah (Back / Forward browser)
  useEffect(() => {
    const lp = searchParams ? (searchParams.get("layanan") || searchParams.get("filter")) : null
    if (lp !== null && lp !== undefined) {
      setSelectedLayanan(lp || "Semua Layanan")
    }
    const sp = searchParams ? searchParams.get("status") : null
    if (sp !== null && sp !== undefined) {
      setSelectedStatus(sp || "semua")
    }
    const dp = searchParams ? searchParams.get("date") : null
    if (dp && /^\d{4}-\d{2}-\d{2}$/.test(dp)) {
      const parsed = new Date(dp + "T00:00:00")
      if (!isNaN(parsed.getTime())) {
        setDate(parsed)
        setCurrentWeekMonday(getMonday(parsed))
      }
    }
  }, [searchParams])

  // Helper update URL query param tanpa reload halaman
  const updateUrlParams = (updates: Record<string, string | null | undefined>) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "")
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === "semua" || val === "Semua Layanan") {
        params.delete(key)
      } else {
        params.set(key, val)
      }
    })
    const qs = params.toString()
    const basePath = isBiroContext ? "/admin-biro/jadwal" : "/admin/jadwal"
    const targetUrl = qs ? `${basePath}?${qs}` : basePath
    router.replace(targetUrl as any, { scroll: false })
  }

  const handleLayananChange = (newLayanan: string) => {
    setSelectedLayanan(newLayanan)
    updateUrlParams({ layanan: newLayanan })
  }

  const handleStatusChange = (newStatus: string) => {
    setSelectedStatus(newStatus)
    updateUrlParams({ status: newStatus })
  }

  // ── 2. Toast Trigger & Action Handlers ──
  const triggerToast = (message: string, type: "success" | "danger" = "success") => {
    setActionToast({ message, type })
    setTimeout(() => setActionToast(null), 3500)
  }

  const handleCopyWhatsAppMessage = (session: ClientSessionToday) => {
    const text = formatWhatsAppMessage(session)
    navigator.clipboard.writeText(text)
    triggerToast(`Pesan jadwal untuk ${session.namaKlien} berhasil disalin ke clipboard!`, "success")
  }

  const handleCopyWhatsAppPsikologMessage = (session: ClientSessionToday) => {
    const text = formatWhatsAppPsikologReminder(session)
    navigator.clipboard.writeText(text)
    triggerToast(`Pesan pengingat jadwal untuk ${session.psikolog} berhasil disalin!`, "success")
  }

  const handleMarkCompleted = async (id: string, namaKlien: string) => {
    try {
      await adminService.updateBookingStatus(id, "COMPLETED")
    } catch (err: any) {
      console.warn("Update status error:", err?.response?.data?.message || err.message)
    }
    setTodaySessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "Selesai", isUpcomingNearest: false } : s))
    )
    triggerToast(`Sesi ${namaKlien} berhasil ditandai Selesai!`, "success")
    fetchJadwalData()
  }

  const handleCancelSession = async (id: string, namaKlien: string) => {
    const targetToday = todaySessions.find((s) => s.id === id)
    const targetBooked = bookedSessions.find((s) => s.id === id)
    const targetCombined = currentWeekAllSessions.find((s) => s.id === id)

    const dateKey =
      (targetBooked && targetBooked.date) ||
      (targetCombined && targetCombined.date) ||
      targetToday?.date ||
      formatDateKey(date || new Date())

    const waktu = targetToday?.waktu || targetBooked?.waktu || targetCombined?.waktu || ""
    const psikolog = targetToday?.psikolog || targetBooked?.psikolog || targetCombined?.psikolog || ""

    // Validasi aturan bisnis: Pembatalan hanya bisa dilakukan maksimal H-1 hari (tidak bisa di hari H)
    if (!canCancelSession(dateKey)) {
      triggerToast(
        "Pembatalan sesi hanya dapat dilakukan maksimal H-1 hari. Sesi pada hari H tidak dapat dibatalkan.",
        "danger"
      )
      return
    }

    try {
      await adminService.updateBookingStatus(id, "CANCELLED")
    } catch (err: any) {
      try {
        await bookingService.cancelBooking(id)
      } catch (err2: any) {
        console.warn("Cancel status backend warning:", err?.response?.data?.message || err2?.message || err.message)
      }
    }

    recordCancelledSession({
      id,
      date: dateKey,
      waktu,
      namaKlien,
      psikolog,
    })

    setTodaySessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "Dibatalkan", isUpcomingNearest: false } : s))
    )

    setBookedSessions((prev) =>
      prev.map((b) =>
        b.id === id || (b.date === dateKey && b.waktu === waktu)
          ? { ...b, status: "Dibatalkan" }
          : b
      )
    )

    // Muat ulang data terbaru dari backend agar sinkron 100%
    fetchJadwalData()

    // Kembalikan slot ke localStorage empathika_custom_jadwal_slots agar langsung muncul kembali di halaman client
    try {
      const raw = localStorage.getItem("empathika_custom_jadwal_slots")
      const currentSlots: any[] = raw ? JSON.parse(raw) : []
      const time5 = (waktu || "").replace("WIB", "").trim().split("-")[0].trim().substring(0, 5)
      const end5 = (waktu || "").includes("-")
        ? (waktu || "").split("-")[1].replace("WIB", "").trim().substring(0, 5)
        : ""

      const alreadyExists = currentSlots.some(
        (s: any) =>
          s.tanggal === dateKey &&
          (s.jam_mulai || "").trim().substring(0, 5) === time5
      )

      if (!alreadyExists && time5) {
        currentSlots.push({
          id: id || `slot-restored-${Date.now()}`,
          tanggal: dateKey,
          jam_mulai: time5,
          jam_selesai: end5 || "10:00",
          nama_psikolog: psikolog,
          id_psikolog: targetToday?.idPsikolog || undefined,
          status: "TERSEDIA",
          tipe_jadwal: "KONSULTASI",
          metode:
            targetToday?.tipe?.includes("Online")
              ? "Online"
              : targetToday?.tipe?.includes("Offline")
                ? "Offline"
                : "Keduanya",
        })
        localStorage.setItem(
          "empathika_custom_jadwal_slots",
          JSON.stringify(currentSlots)
        )
      } else if (alreadyExists && time5) {
        const updated = currentSlots.map((s: any) => {
          if (
            s.tanggal === dateKey &&
            (s.jam_mulai || "").trim().substring(0, 5) === time5
          ) {
            return { ...s, status: "TERSEDIA" }
          }
          return s
        })
        localStorage.setItem(
          "empathika_custom_jadwal_slots",
          JSON.stringify(updated)
        )
      }
      window.dispatchEvent(new Event("storage"))
    } catch (e) {
      console.warn("Gagal mengembalikan slot ke localStorage:", e)
    }

    triggerToast(`Sesi ${namaKlien} (${waktu}) telah dibatalkan.`, "danger")
    fetchJadwalData()
  }

  const handleConfirmReschedule = async (
    id: string,
    newDate: string,
    newWaktu: string,
    alasan?: string
  ) => {
    const targetToday = todaySessions.find((s) => s.id === id)
    const targetBooked = bookedSessions.find((s) => s.id === id)
    const targetCombined = currentWeekAllSessions.find((s) => s.id === id)

    const dateKey =
      (targetBooked && targetBooked.date) ||
      (targetCombined && targetCombined.date) ||
      targetToday?.date ||
      formatDateKey(date || new Date())

    const waktu = targetToday?.waktu || targetBooked?.waktu || targetCombined?.waktu || ""
    const namaKlien = targetToday?.namaKlien || targetBooked?.namaKlien || "Klien"
    const psikolog = targetToday?.psikolog || targetBooked?.psikolog || targetCombined?.psikolog || ""

    // Aturan Bisnis: Reschedule HANYA BISA dilakukan maksimal H-3 jam sebelum sesi dimulai
    if (!canRescheduleSession(dateKey, waktu)) {
      triggerToast(
        "Reschedule tidak dapat dilakukan karena batas waktu maksimal reschedule (H-3 jam sebelum sesi dimulai) telah terlewati.",
        "danger"
      )
      return
    }

    try {
      // 1. Kirim permintaan reschedule ke database backend
      await adminService.rescheduleBooking(id, {
        newDate,
        newWaktu,
        alasan,
      })

      // 2. Simpan catatan reschedule untuk penandaan visual status
      recordRescheduledSession({
        id,
        date: dateKey,
        waktu,
        newDate,
        newWaktu,
        namaKlien,
        psikolog,
        idPsikolog: targetToday?.idPsikolog || targetBooked?.id_psikolog,
        layanan: targetToday?.layanan || targetBooked?.layanan,
        metode: targetToday?.tipe?.includes("Offline") ? "Offline" : "Online",
        alasan,
      })

      triggerToast(
        `Sesi ${namaKlien} berhasil dijadwalkan ulang (Reschedule) ke ${newDate} (${newWaktu}).`,
        "success"
      )
      setSessionToReschedule(null)
      if (selectedDetailSession && selectedDetailSession.id === id) {
        setSelectedDetailSession(null)
      }
      // 3. Muat ulang jadwal langsung dari database agar slot lama kembali TERSEDIA dan booking berpindah ke tanggal baru
      await fetchJadwalData()
    } catch (err: any) {
      console.error("Gagal reschedule booking ke database:", err)
      const msg = err?.response?.data?.message || err?.message || "Gagal menjadwalkan ulang sesi."
      triggerToast(msg, "danger")
    }
  }

  const handleSelectWeeklySession = (session: BookedAssessment) => {
    const isClientBooked = !session.isAvailableSlot && session.namaKlien && session.namaKlien !== "Tersedia"
    const isResched = session.status === "Reschedule" || session.isRescheduled

    const now = new Date()
    const todayDateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    const sessionDateKey = session.date || (session as any).tanggal || ""
    const { endMinutes } = parseTimeRangeMinutes(session.waktu)
    const currentMinutes = now.getHours() * 60 + now.getMinutes()

    const isPast =
      Boolean(sessionDateKey && sessionDateKey < todayDateKey) ||
      Boolean(sessionDateKey && sessionDateKey === todayDateKey && endMinutes > 0 && currentMinutes >= endMinutes)

    const isCompleted =
      session.status === "Selesai" ||
      session.status === "COMPLETED" ||
      (isClientBooked && isPast)

    let finalStatus: ClientSessionStatus = "Menunggu Jadwal"
    if (session.status === "Dibatalkan" || (session as any).isCancelled) {
      finalStatus = "Dibatalkan"
    } else if (isResched) {
      finalStatus = "Reschedule"
    } else if (isCompleted) {
      finalStatus = "Selesai"
    }

    const converted: ClientSessionToday = {
      id: session.id,
      date: session.date,
      tanggal: session.date,
      waktu: session.waktu,
      namaKlien: session.namaKlien || "",
      klienId: session.klienId || "",
      kontak: session.kontak || undefined,
      psikolog: session.psikolog || "",
      idPsikolog: session.id_psikolog,
      noTeleponPsikolog: session.noTeleponPsikolog,
      layanan: session.layanan,
      tipe: session.metode === "Online" ? "Online [Zoom]" : "Offline [Klinik]",
      catatan: session.catatan,
      status: finalStatus,
      isPaid: true,
    }
    setSelectedDetailSession(converted)
  }

  // ── 3. Filter Layanan & Derived Values ──
  const layananOptions = useMemo(() => {
    const defaultList = ["Semua Layanan", "Konsultasi", "Asesmen"]
    const set = new Set<string>(defaultList)
    todaySessions.forEach((s) => {
      if (s.layanan) set.add(s.layanan.trim())
    })
    bookedSessions.forEach((b) => {
      if (b.layanan) set.add(b.layanan.trim())
    })
    try {
      const rawLocal = localStorage.getItem("empathika_admin_layanan_list")
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal)
        if (Array.isArray(parsed)) {
          parsed.forEach((item: any) => {
            if (item.status !== "Nonaktif" && item.layanan) {
              set.add(item.layanan.trim())
            }
          })
        }
      }
    } catch { }
    return Array.from(set)
  }, [todaySessions, bookedSessions])

  const matchLayanan = (itemLayanan: string, filter: string) => {
    if (!filter || filter === "Semua Layanan" || filter === "semua") return true
    const itemNorm = (itemLayanan || "").trim().toLowerCase()
    const filterNorm = (filter || "").trim().toLowerCase()
    if (itemNorm === filterNorm) return true
    if (
      (filterNorm.includes("konseling") || filterNorm.includes("konsultasi")) &&
      (itemNorm.includes("konseling") || itemNorm.includes("konsultasi"))
    ) {
      return true
    }
    if (filterNorm.includes("asesmen") && itemNorm.includes("asesmen")) return true
    if (filterNorm.includes("hipnoterapi") && itemNorm.includes("hipnoterapi")) return true
    return itemNorm.includes(filterNorm)
  }

  const filteredTodaySessions = useMemo(() => {
    return todaySessions.filter((s) => {
      const matchLay = matchLayanan(s.layanan, selectedLayanan)
      if (!matchLay) return false
      if (selectedStatus === "berlangsung") {
        return s.status === "Sedang Berlangsung"
      }
      if (selectedStatus === "selesai") {
        return s.status === "Selesai"
      }
      if (selectedStatus === "menunggu") {
        return s.status === "Menunggu Jadwal" || s.status === "Segera Dimulai"
      }
      return true
    })
  }, [todaySessions, selectedLayanan, selectedStatus])

  const stats = useMemo(() => {
    const byLayanan = todaySessions.filter((s) => matchLayanan(s.layanan, selectedLayanan))
    const total = byLayanan.length
    const sedangBerlangsung = byLayanan.filter((s) => s.status === "Sedang Berlangsung").length
    const selesai = byLayanan.filter((s) => s.status === "Selesai").length
    const menunggu = byLayanan.filter(
      (s) => s.status === "Menunggu Jadwal" || s.status === "Segera Dimulai"
    ).length
    return { total, sedangBerlangsung, selesai, menunggu }
  }, [todaySessions, selectedLayanan])

  // ── 4. Calendar & Date Configurations ──
  const today = useMemo(() => new Date(), [])
  const formattedSelectedDate = useMemo(() => {
    const d = date || today
    return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}`
  }, [date, today])
  const formattedDate = formattedSelectedDate

  const datePickerValue = useMemo(() => {
    const d = date || today
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${y}-${m}-${day}`
  }, [date, today])

  // Helper menghitung status sesi secara dinamis berdasarkan jam lokal riil saat ini
  const applyTimeStatusToSessions = useCallback(
    (sessions: ClientSessionToday[], targetDateKey?: string): ClientSessionToday[] => {
      const now = new Date()
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
      const activeDateKey = targetDateKey || todayKey
      const isTargetToday = activeDateKey === todayKey
      const currentMinutes = now.getHours() * 60 + now.getMinutes()

      let foundNearestStartMinutes: number | null = null

      return sessions.map((item) => {
        const itemStatus = (item.status || "").toLowerCase()
        if (
          itemStatus === "dibatalkan" ||
          itemStatus.includes("refund") ||
          itemStatus === "cancelled"
        ) {
          return { ...item, status: "Dibatalkan" as const, isUpcomingNearest: false }
        }
        if (itemStatus === "reschedule") {
          return { ...item, status: "Reschedule" as const, isUpcomingNearest: false }
        }
        if (itemStatus === "selesai" || itemStatus === "completed") {
          return { ...item, status: "Selesai" as const, isUpcomingNearest: false }
        }

        const sessionDateKey = item.date || item.tanggal || activeDateKey

        if (sessionDateKey < todayKey || (!isTargetToday && activeDateKey < todayKey)) {
          return { ...item, status: "Selesai" as const, isUpcomingNearest: false }
        }

        if (sessionDateKey > todayKey || (!isTargetToday && activeDateKey > todayKey)) {
          return { ...item, status: "Menunggu Jadwal" as const, isUpcomingNearest: false }
        }

        const { startMinutes, endMinutes } = parseTimeRangeMinutes(item.waktu)

        if (endMinutes && currentMinutes >= endMinutes) {
          return { ...item, status: "Selesai" as const, isUpcomingNearest: false }
        }

        if (startMinutes && endMinutes && currentMinutes >= startMinutes && currentMinutes < endMinutes) {
          return {
            ...item,
            status: "Sedang Berlangsung" as const,
            isUpcomingNearest: false,
          }
        }

        if (startMinutes && currentMinutes < startMinutes) {
          if (foundNearestStartMinutes === null) {
            foundNearestStartMinutes = startMinutes
          }
          if (startMinutes === foundNearestStartMinutes) {
            return {
              ...item,
              status: "Segera Dimulai" as const,
              isUpcomingNearest: true,
            }
          }
          return {
            ...item,
            status: "Menunggu Jadwal" as const,
            isUpcomingNearest: false,
          }
        }

        return {
          ...item,
          status: item.status || "Menunggu Jadwal",
          isUpcomingNearest: false,
        }
      })
    },
    []
  )

  const nearestSessions = useMemo(() => {
    const now = new Date()
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`

    if (datePickerValue && datePickerValue !== todayKey) {
      return []
    }

    const currentMinutes = now.getHours() * 60 + now.getMinutes()
    const rescheduledList = getRescheduledSessions()

    const isExcluded = (s: ClientSessionToday) => {
      const st = (s.status || "").toLowerCase()
      if (
        st === "reschedule" ||
        st === "dibatalkan" ||
        st.includes("refund") ||
        st === "cancelled" ||
        st === "selesai" ||
        st === "completed"
      ) {
        return true
      }
      if (
        isSessionRescheduled(
          { id: s.id, date: s.date || s.tanggal, waktu: s.waktu, namaKlien: s.namaKlien },
          rescheduledList
        )
      ) {
        return true
      }
      return false
    }

    // 1. Cek sesi yang sedang berlangsung saat ini (bisa multiple paralel dari psikolog berbeda)
    const ongoing = filteredTodaySessions.filter((s) => {
      if (isExcluded(s)) return false
      if (s.status === "Sedang Berlangsung") return true
      const { startMinutes, endMinutes } = parseTimeRangeMinutes(s.waktu)
      return Boolean(startMinutes && endMinutes && currentMinutes >= startMinutes && currentMinutes < endMinutes)
    })
    if (ongoing.length > 0) return ongoing

    // 2. Cek semua sesi yang segera dimulai di jam terdekat yang sama
    const upcoming = filteredTodaySessions.filter((s) => {
      if (isExcluded(s)) return false
      if (s.status !== "Segera Dimulai" && !s.isUpcomingNearest) return false
      const { endMinutes } = parseTimeRangeMinutes(s.waktu)
      return endMinutes > currentMinutes
    })
    if (upcoming.length > 0) return upcoming

    // 3. Fallback: ambil semua sesi terdekat yang belum mulai (jam paling awal berikutnya)
    const validFuture = filteredTodaySessions
      .filter((s) => {
        if (isExcluded(s)) return false
        const { startMinutes } = parseTimeRangeMinutes(s.waktu)
        return Boolean(startMinutes && startMinutes > currentMinutes)
      })
      .sort((a, b) => {
        const aMin = parseTimeRangeMinutes(a.waktu).startMinutes || 0
        const bMin = parseTimeRangeMinutes(b.waktu).startMinutes || 0
        return aMin - bMin
      })

    if (validFuture.length > 0) {
      const earliestStart = parseTimeRangeMinutes(validFuture[0].waktu).startMinutes
      return validFuture.filter((s) => parseTimeRangeMinutes(s.waktu).startMinutes === earliestStart)
    }

    return []
  }, [filteredTodaySessions, datePickerValue])

  const nearestSession = nearestSessions.length > 0 ? nearestSessions[0] : null

  // ── 5. Dynamic Time Update (Sinkronisasi Jam Lokal Real-Time) ──
  useEffect(() => {
    setTodaySessions((prev) => applyTimeStatusToSessions(prev, datePickerValue))

    const interval = setInterval(() => {
      setTodaySessions((prev) => applyTimeStatusToSessions(prev, datePickerValue))
    }, 15000)

    return () => clearInterval(interval)
  }, [applyTimeStatusToSessions, datePickerValue])

  // Muat data jadwal & sesi riil langsung dari Database PostgreSQL
  const fetchJadwalData = useCallback(async () => {
    setIsLoading(true)
    try {
      const res: any = isBiroContext
        ? await biroAdminService.getJadwal({ date: datePickerValue })
        : await adminService.getJadwal({ date: datePickerValue })
      const rescheduledList = mergeRescheduleHistory(res?.rescheduleHistory, getRescheduledSessions())
      const cancelledList = getCancelledSessions()

      if (res) {
        let finalToday: ClientSessionToday[] = []
        if (Array.isArray(res.todaySessions)) {
          const mappedToday: ClientSessionToday[] = res.todaySessions
            .filter((s: any) => {
              const isCanc = isSessionCancelled(
                { id: s.id, date: s.tanggal, waktu: s.waktuRange, namaKlien: s.namaKlien },
                cancelledList
              )
              // Jika dibatalkan dan tidak ada klien aktif, hapus dari daftar sesi harian
              return !isCanc && s.status !== "Dibatalkan" && s.status !== "CANCELLED"
            })
            .map((s: any) => {
              const isAsesmen =
                (s.tipe_jadwal || "").toUpperCase() === "ASESMEN" ||
                (s.layanan || "").toLowerCase().includes("asesmen")
              const isResched = isSessionRescheduled(
                { id: s.id, date: s.tanggal, waktu: s.waktuRange, namaKlien: s.namaKlien },
                rescheduledList
              )

              let finalStatus = s.status as ClientSessionStatus
              if (isResched) {
                finalStatus = "Reschedule"
              }

              return {
                id: s.id,
                date: s.tanggal,
                waktu: s.waktuRange,
                namaKlien: s.namaKlien,
                klienId: s.idKlien,
                kontak: s.noTelepon,
                psikolog: isAsesmen ? "" : s.psikolog,
                idPsikolog: isAsesmen ? null : s.idPsikolog,
                noTeleponPsikolog: isAsesmen ? null : s.noTeleponPsikolog,
                layanan: s.layanan,
                tipe: s.metode === "Online" ? "Online [Zoom]" : "Offline [Klinik]",
                catatan: s.deskripsiTrauma || undefined,
                status: finalStatus,
                tanggal: s.tanggal,
                canRefund: s.canRefund,
                isPastH1: s.isPastH1,
                isRefunded: s.isRefunded,
                isPaid: s.isPaid,
                refundDeadline: s.refundDeadline,
                nominalRefund: s.nominalRefund,
                idTransaksi: s.idTransaksi,
                kodeTransaksi: s.kodeTransaksi,
                bookingId: s.bookingId || s.id_booking || undefined,
              }
            })

          // Pastikan jika tanggal hari ini / yang dipilih adalah tanggal awal sesi reschedule,
          // sesi tersebut tetap muncul sebagai status Reschedule
          rescheduledList.forEach((r) => {
            if (r.date === datePickerValue && r.waktu) {
              const exists = mappedToday.some(
                (t) => (r.id && t.id === r.id) || t.waktu === r.waktu
              )
              if (!exists) {
                mappedToday.push({
                  id: r.id || `resched-${r.date}-${r.waktu}`,
                  date: r.date,
                  tanggal: r.date,
                  waktu: r.waktu,
                  namaKlien: r.namaKlien || "",
                  klienId: "",
                  kontak: "",
                  psikolog: r.psikolog || "",
                  idPsikolog: r.idPsikolog,
                  layanan: r.layanan || "Konsultasi Psikologi",
                  tipe: r.metode?.includes("Offline") ? "Offline [Klinik]" : "Online [Zoom]",
                  catatan: r.alasan ? `Reschedule: ${r.alasan}` : undefined,
                  status: "Reschedule",
                  isPaid: true,
                })
              } else {
                const idx = mappedToday.findIndex(
                  (t) => (r.id && t.id === r.id) || t.waktu === r.waktu
                )
                if (idx !== -1) {
                  mappedToday[idx] = {
                    ...mappedToday[idx],
                    status: "Reschedule",
                    namaKlien: r.namaKlien || mappedToday[idx].namaKlien,
                  }
                }
              }
            }
          })

          finalToday = applyTimeStatusToSessions(mappedToday, datePickerValue)
          setTodaySessions(finalToday)
        } else {
          setTodaySessions([])
        }

        if (Array.isArray(res.weeklyGrid)) {
          // Deduplikasi weeklyGrid jika terdapat slot duplikat di jam dan tanggal yang sama
          // Prioritaskan slot yang memiliki booking aktif klien
          const gridMap = new Map<string, any>()
          res.weeklyGrid.forEach((w: any) => {
            const key = `${w.date}_${w.timeSlot}_${w.id_psikolog || ""}`
            const existing = gridMap.get(key)
            const hasBooking = Boolean(w.clientName && w.clientName.toLowerCase() !== "tersedia" && w.status !== "Dibatalkan" && !w.isCancelled)
            if (!existing) {
              gridMap.set(key, w)
            } else {
              const existingHasBooking = Boolean(existing.clientName && existing.clientName.toLowerCase() !== "tersedia" && existing.status !== "Dibatalkan" && !existing.isCancelled)
              if (!existingHasBooking && hasBooking) {
                gridMap.set(key, w)
              }
            }
          })
          const deduplicatedWeekly = Array.from(gridMap.values())

          const mappedWeekly: BookedAssessment[] = deduplicatedWeekly.map((w: any) => {
            const isAsesmen = isAsesmenSession({ tipe_jadwal: w.tipe_jadwal, layanan: w.layanan })
            const isAvailable = w.statusSlot === "TERSEDIA" && (!w.clientName || w.clientName === "Tersedia")

            // Cek apakah slot ini merupakan tanggal & jam awal dari sesi yang di-reschedule
            // Jangan timpa slot yang sudah kembali TERSEDIA atau sudah dibooking klien baru yang berbeda
            const reschedRecord = !isAvailable
              ? findOriginalRescheduledRecord(
                  { id: w.id, date: w.date, waktu: w.timeSlot, namaKlien: w.clientName },
                  rescheduledList
                )
              : undefined
            const isDifferentClient = isDifferentRescheduleClient(w.clientName, reschedRecord?.namaKlien)
            const isResched = Boolean(reschedRecord) && !isDifferentClient
            const isCanc = !isAvailable && !isResched && (
              isSessionCancelled(
                { id: w.id, date: w.date, waktu: w.timeSlot, namaKlien: w.clientName, status: w.status, isBooked: w.isBooked },
                cancelledList
              ) || w.status === "Dibatalkan" || (w as any).isCancelled
            )

            let finalWeeklyStatus = w.status || (w.statusSlot === "TERSEDIA" ? "Tersedia" : "Aktif")
            let clientName = w.clientName || (w.statusSlot === "TERSEDIA" ? "Tersedia" : undefined)
            let layananName = w.layanan

            if (isResched && reschedRecord) {
              finalWeeklyStatus = "Reschedule"
              clientName = reschedRecord.namaKlien || clientName || "Klien Terdaftar"
              if (reschedRecord.layanan) layananName = reschedRecord.layanan
            } else if (isCanc) {
              // Jika dibatalkan dan tidak ada klien aktif, slot kembali bersih menjadi Tersedia
              finalWeeklyStatus = "Tersedia"
              clientName = undefined
              layananName = isAsesmen ? "Asesmen Tersedia" : "Slot Tersedia"
            } else if (isAvailable) {
              finalWeeklyStatus = "Tersedia"
            } else {
              const { endMinutes } = parseTimeRangeMinutes(w.timeSlot)
              const now = new Date()
              const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
              const currentMinutes = now.getHours() * 60 + now.getMinutes()
              const isPastTime =
                w.date < todayKey ||
                (w.date === todayKey && endMinutes > 0 && currentMinutes >= endMinutes)

              if (w.status === "Selesai" || w.status === "COMPLETED" || isPastTime) {
                finalWeeklyStatus = "Selesai"
              }
            }

            return {
              id: w.id,
              date: w.date,
              waktu: w.timeSlot,
              layanan: layananName,
              metode: ((reschedRecord?.metode?.includes("Offline") ? "Offline" : reschedRecord?.metode?.includes("Online") ? "Online" : w.metode) || "Online") as "Online" | "Offline",
              namaKlien: clientName,
              kontak: isCanc ? undefined : (w.kontak || w.no_telepon || undefined),
              klienId: isCanc ? undefined : (w.klienId || undefined),
              psikolog: isAsesmen ? "" : (reschedRecord?.psikolog || w.psikologName),
              id_psikolog: reschedRecord?.idPsikolog || w.id_psikolog,
              noTeleponPsikolog: w.noTeleponPsikolog,
              catatan: isCanc ? undefined : w.catatan,
              status: finalWeeklyStatus,
              isAvailableSlot: isResched ? false : (isAvailable || isCanc),
              tipe_jadwal: isAsesmen ? "ASESMEN" : "KONSULTASI",
              isBooked: (isResched || isCanc)
                ? false
                : (w.isBooked ??
                  (w.statusSlot === "SUDAH_DIBOOKING" ||
                    (Boolean(w.clientName) && w.clientName !== "Tersedia"))),
              isRescheduled: isResched,
            }
          })

          // Pastikan sesi reschedule pada tanggal awal muncul di weekly grid tanpa menimpa slot TERSEDIA
          rescheduledList.forEach((r) => {
            if (!r.date || !r.waktu) return
            const exists = mappedWeekly.some(
              (w) => w.isRescheduled && w.date === r.date && (w.waktu === r.waktu || (r.id && w.id === r.id))
            )
            if (!exists) {
              mappedWeekly.push({
                id: `resched-${r.date}-${r.waktu}-${r.id || "item"}`,
                date: r.date,
                waktu: r.waktu,
                layanan: r.layanan || "Konsultasi Psikologi",
                metode: (r.metode?.includes("Offline") ? "Offline" : "Online") as "Online" | "Offline",
                namaKlien: r.namaKlien || "",
                kontak: undefined,
                klienId: undefined,
                psikolog: r.psikolog || "",
                id_psikolog: r.idPsikolog,
                status: "Reschedule",
                isAvailableSlot: false,
                tipe_jadwal: (r.layanan || "").toLowerCase().includes("asesmen") ? "ASESMEN" : "KONSULTASI",
                isBooked: false,
                isRescheduled: true,
              })
            }
          })

          setBookedSessions(mappedWeekly)

          // Simpan ke memory & session cache agar saat admin berpindah menu data langsung muncul instan
          adminJadwalMemoryCache = {
            todaySessions: finalToday,
            bookedSessions: mappedWeekly,
            dateKey: datePickerValue,
          }
          try {
            sessionStorage.setItem(
              "empathika_admin_jadwal_cache",
              JSON.stringify({
                todaySessions: finalToday,
                bookedSessions: mappedWeekly,
                dateKey: datePickerValue,
              })
            )
          } catch { }
        } else {
          setBookedSessions([])
        }
      }
    } catch (err: any) {
      console.warn("Notice loading admin jadwal:", err?.message)
    } finally {
      setIsLoading(false)
    }
  }, [datePickerValue, applyTimeStatusToSessions])

  useEffect(() => {
    fetchJadwalData()

    const handleStorageChange = () => {
      fetchJadwalData()
    }
    window.addEventListener("storage", handleStorageChange)
    window.addEventListener("empathika_session_cancelled", handleStorageChange)
    window.addEventListener("empathika_session_rescheduled", handleStorageChange)
    return () => {
      window.removeEventListener("storage", handleStorageChange)
      window.removeEventListener("empathika_session_cancelled", handleStorageChange)
      window.removeEventListener("empathika_session_rescheduled", handleStorageChange)
    }
  }, [fetchJadwalData])

  const handleSelectDate = (newDate: Date | undefined) => {
    setDate(newDate)
    if (newDate) {
      setCurrentWeekMonday(getMonday(newDate))
      const y = newDate.getFullYear()
      const m = String(newDate.getMonth() + 1).padStart(2, "0")
      const day = String(newDate.getDate()).padStart(2, "0")
      updateUrlParams({ date: `${y}-${m}-${day}` })
    } else {
      updateUrlParams({ date: null })
    }
  }

  // ── 6. Weekly Grid & Navigation Logic ──
  const weekDays = useMemo(() => {
    const dayNames = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
    const monthNamesShort = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agus", "Sep", "Okt", "Nov", "Des"]

    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(currentWeekMonday)
      d.setDate(currentWeekMonday.getDate() + i)
      const dateKey = formatDateKey(d)
      return {
        dayName: dayNames[i],
        dateKey,
        dateLabel: `${d.getDate()} ${monthNamesShort[d.getMonth()]}`,
        isSameAsSelected: date ? dateKey === formatDateKey(date) : false,
      }
    })
  }, [currentWeekMonday, date])

  const currentWeekAllSessions = useMemo(() => {
    const combined: BookedAssessment[] = []

    todaySessions.forEach((ts) => {
      if (!ts.namaKlien || ts.namaKlien.toLowerCase() === "tersedia") return

      const sessionDateKey = ts.date || (ts as any).tanggal || formatDateKey(today)
      combined.push({
        id: ts.id,
        date: sessionDateKey,
        waktu: ts.waktu,
        layanan: ts.layanan,
        metode: ts.tipe.toLowerCase().includes("online") ? "Online" : "Offline",
        namaKlien: ts.namaKlien,
        kontak: ts.kontak,
        klienId: ts.klienId,
        psikolog: ts.psikolog,
        id_psikolog: ts.idPsikolog,
        noTeleponPsikolog: ts.noTeleponPsikolog,
        catatan: ts.catatan,
        status: ts.status,
        isBooked: true,
      })
    })

    bookedSessions.forEach((bs) => {
      // Di jadwal mingguan admin, masukkan sesi yang sudah dibooking dan slot asesmen yang dibuka admin
      const isAsesmen =
        (bs.tipe_jadwal || "").toUpperCase() === "ASESMEN" ||
        (bs.layanan || "").toLowerCase().includes("asesmen")
      const isUnbooked =
        bs.isAvailableSlot ||
        bs.status === "Tersedia" ||
        !bs.namaKlien ||
        bs.namaKlien.toLowerCase() === "tersedia" ||
        bs.layanan === "Slot Tersedia" ||
        bs.layanan === "Slot Asesmen" ||
        bs.layanan === "Asesmen Tersedia"
      // [DINONAKTIFKAN SEMENTARA] Slot asesmen kosong tidak ditampilkan di jadwal mingguan.
      // Untuk memulihkan tampilan slot asesmen kosong, buka komentar baris di bawah dan hapus "if (isUnbooked) return".
      // if (isUnbooked && !isAsesmen) return
      if (isUnbooked) return

      const existingIdx = combined.findIndex(
        (c) =>
          c.id === bs.id ||
          (c.date === bs.date && c.waktu === bs.waktu && (!c.id_psikolog || !bs.id_psikolog || c.id_psikolog === bs.id_psikolog))
      )
      if (existingIdx === -1) {
        combined.push(bs)
      } else {
        const existing = combined[existingIdx]
        const existingIsUnbooked = existing.isAvailableSlot || existing.status === "Tersedia" || !existing.namaKlien || existing.namaKlien.toLowerCase() === "tersedia"
        const bsHasBooking = Boolean(bs.namaKlien && bs.namaKlien.toLowerCase() !== "tersedia" && bs.status !== "Dibatalkan" && !bs.isCancelled)
        if (existingIsUnbooked && bsHasBooking) {
          combined[existingIdx] = bs
        }
      }
    })

    const cancelledList = getCancelledSessions()
    return combined.filter((s) => {
      const isAsesmen =
        (s.tipe_jadwal || "").toUpperCase() === "ASESMEN" ||
        (s.layanan || "").toLowerCase().includes("asesmen")
      const isUnbooked =
        s.isAvailableSlot ||
        s.status === "Tersedia" ||
        !s.namaKlien ||
        s.namaKlien.toLowerCase() === "tersedia" ||
        s.layanan === "Slot Tersedia" ||
        s.layanan === "Slot Asesmen" ||
        s.layanan === "Asesmen Tersedia"
      // [DINONAKTIFKAN SEMENTARA] Slot asesmen kosong tidak ditampilkan di jadwal mingguan.
      // Untuk memulihkan tampilan slot asesmen kosong, buka komentar baris di bawah dan hapus "if (isUnbooked) return false".
      // if (isUnbooked && !isAsesmen) return false
      if (isUnbooked) return false
      if (s.status === "Dibatalkan" || isSessionCancelled(s, cancelledList)) return false
      return true
    })
  }, [bookedSessions, todaySessions, today])

  const thisWeekMonday = useMemo(() => getMonday(today), [today])
  const weeksDiff = useMemo(() => {
    return Math.round(
      (currentWeekMonday.getTime() - thisWeekMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)
    )
  }, [currentWeekMonday, thisWeekMonday])

  // Batas riwayat mundur maksimal 3 bulan (~12 minggu) ke belakang
  const canGoPrevWeek = weeksDiff > -12
  const isCurrentWeek = weeksDiff === 0

  const goToCurrentWeek = () => {
    setCurrentWeekMonday(new Date(thisWeekMonday))
    setDate(new Date(today))
  }

  const weekRangeTitle = useMemo(() => {
    const start = new Date(currentWeekMonday)
    const end = new Date(currentWeekMonday)
    end.setDate(currentWeekMonday.getDate() + 6)

    const monthNames = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember",
    ]

    if (start.getMonth() === end.getMonth()) {
      return `${start.getDate()} - ${end.getDate()} ${monthNames[start.getMonth()]} ${start.getFullYear()}`
    } else {
      return `${start.getDate()} ${monthNames[start.getMonth()].slice(0, 4)} - ${end.getDate()} ${monthNames[end.getMonth()]} ${end.getFullYear()}`
    }
  }, [currentWeekMonday])

  const goToPrevWeek = () => {
    if (!canGoPrevWeek) return
    const prev = new Date(currentWeekMonday)
    prev.setDate(currentWeekMonday.getDate() - 7)
    setCurrentWeekMonday(prev)
  }

  const goToNextWeek = () => {
    const next = new Date(currentWeekMonday)
    next.setDate(currentWeekMonday.getDate() + 7)
    setCurrentWeekMonday(next)
  }

  const handleBooking = async (
    times: string[],
    metode: "Online" | "Offline" | "Keduanya" = "Offline",
    layanan?: string
  ) => {
    if (!date || times.length === 0) return
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, "0")
    const day = String(date.getDate()).padStart(2, "0")
    const tanggalStr = `${y}-${m}-${day}`

    setIsLoading(true)
    let successCount = 0
    const failErrors: string[] = []

    for (const finalWaktu of times) {
      const parts = finalWaktu.split("-").map((p) => p.trim())
      const jamMulai = parts[0]?.substring(0, 5) || "09:00"
      const jamSelesai = parts[1]?.substring(0, 5) || "10:00"

      const isCancelledSlot = isSessionCancelled({ date: tanggalStr, waktu: finalWaktu })

      try {
        await adminService.createJadwalSlot({
          tanggal: tanggalStr,
          jam_mulai: jamMulai,
          jam_selesai: jamSelesai,
          tipe_jadwal: "ASESMEN",
          metode: metode.toUpperCase(),
          layanan: layanan || "Semua Layanan Asesmen",
          force_release: isCancelledSlot,
        })
        successCount++
      } catch (err: any) {
        if (!isCancelledSlot && (err?.message || err?.response?.data?.message || "").includes("bentrok")) {
          try {
            await adminService.createJadwalSlot({
              tanggal: tanggalStr,
              jam_mulai: jamMulai,
              jam_selesai: jamSelesai,
              tipe_jadwal: "ASESMEN",
              metode: metode.toUpperCase(),
              layanan: layanan || "Semua Layanan Asesmen",
              force_release: true,
            })
            successCount++
          } catch (retryErr: any) {
            console.warn(`Gagal membuka slot ${finalWaktu} (retry):`, retryErr?.response?.data?.message || retryErr.message)
            failErrors.push(retryErr?.response?.data?.message || `${finalWaktu} gagal dibuka`)
          }
        } else {
          console.warn(`Gagal membuka slot ${finalWaktu}:`, err?.response?.data?.message || err.message)
          failErrors.push(err?.response?.data?.message || `${finalWaktu} gagal dibuka`)
        }
      }
      try {
        const raw = localStorage.getItem("empathika_custom_jadwal_slots");
        const currentList = raw ? JSON.parse(raw) : [];
        const exists = currentList.some(
          (s: any) =>
            s.tanggal === tanggalStr &&
            (s.jam_mulai || "").substring(0, 5) === jamMulai
        );
        if (!exists) {
          currentList.push({
            id: "slot_" + tanggalStr + "_" + jamMulai + "_" + Date.now(),
            tanggal: tanggalStr,
            jam_mulai: jamMulai,
            jam_selesai: jamSelesai,
            label_waktu: jamMulai + " - " + jamSelesai,
            tipe_jadwal: "ASESMEN",
            metode: metode.toUpperCase(),
            status: "TERSEDIA",
            nama_psikolog: "",
            layanan: layanan || "Semua Layanan Asesmen",
          });
          localStorage.setItem("empathika_custom_jadwal_slots", JSON.stringify(currentList));
          window.dispatchEvent(new Event("storage"));
        }
      } catch { }
    }

    await fetchJadwalData()
    setIsLoading(false)

    if (successCount > 0) {
      const layananText = layanan && layanan !== "Semua Layanan Asesmen" ? ` (${layanan})` : ""
      triggerToast(
        successCount === 1
          ? `Slot jadwal asesmen ${metode}${layananText} (${times[0]}) berhasil dibuka di database!`
          : `${successCount} slot jadwal asesmen ${metode}${layananText} berhasil dibuka di database!`,
        "success"
      )
      setBookingSuccessMsg(
        successCount === 1
          ? `Slot jam ${times[0]} (${metode}${layananText}) berhasil dibuka!`
          : `${successCount} slot jam (${metode}${layananText}) berhasil dibuka sekaligus!`
      )
      setTimeout(() => setBookingSuccessMsg(null), 4500)
    }

    if (failErrors.length > 0 && successCount === 0) {
      triggerToast(`Gagal membuka slot: ${failErrors[0]}`, "danger")
    }
  }

  const handleModalSuccess = async (newSession: NewSessionData) => {
    const cleanWaktu = newSession.waktu.replace(" WIB", "").trim()
    const parts = cleanWaktu.split("-").map((p) => p.trim())
    const jamMulai = parts[0]?.substring(0, 5) || "13:00"
    const jamSelesai = parts[1]?.substring(0, 5) || "14:00"

    const newBooked: BookedAssessment = {
      id: "ab_" + Date.now(),
      date: newSession.tanggal,
      waktu: cleanWaktu,
      layanan: newSession.layanan,
      metode: newSession.metode,
      namaKlien: newSession.namaKlien,
      psikolog: newSession.psikolog,
    }
    setBookedSessions((prev) => [newBooked, ...prev])

    const todayKey = new Date().toISOString().split("T")[0]
    if (newSession.tanggal === todayKey || newSession.tanggal === formatDateKey(new Date())) {
      const newToday: ClientSessionToday = {
        id: "cs_" + Date.now(),
        waktu: cleanWaktu,
        namaKlien: newSession.namaKlien,
        klienId: "",
        kontak: newSession.kontak,
        psikolog: newSession.psikolog,
        layanan: newSession.layanan,
        tipe: newSession.metode === "Online" ? "Online [Zoom]" : "Offline [Klinik]",
        catatan: newSession.catatan || undefined,
        status: "Menunggu Jadwal",
      }
      setTodaySessions((prev) => [newToday, ...prev])
    }

    setBookingSuccessMsg(`Sesi baru untuk ${newSession.namaKlien} (${newSession.waktu}) berhasil dijadwalkan!`)
    setTimeout(() => setBookingSuccessMsg(null), 4000)

    try {
      await adminService.createSesiBaru({
        id_psikolog: newSession.idPsikolog || newSession.psikolog,
        id_layanan: newSession.idLayanan || newSession.layanan,
        tanggal: newSession.tanggal,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        metode: newSession.metode.toUpperCase() === "OFFLINE" ? "OFFLINE" : "ONLINE",
        deskripsi_trauma: newSession.catatan,
        klien: {
          nama: newSession.namaKlien.trim(),
          no_telepon: newSession.kontak.trim(),
        },
      })
      triggerToast(`Sesi ${newSession.layanan} untuk ${newSession.namaKlien} berhasil disimpan ke database!`, "success")
    } catch (err: any) {
      console.warn("Gagal menyimpan sesi baru ke database:", err?.response?.data?.message || err?.message)
      triggerToast(`Gagal menyimpan ke database: ${err?.response?.data?.message || err?.message}`, "danger")
    }

    await fetchJadwalData()
  }

  const handleRemoveWeeklySlot = async (timeToRemove: string, targetDateKey?: string) => {
    const effectiveDateKey = targetDateKey || (date ? formatDateKey(date) : undefined)
    if (!effectiveDateKey) return

    // 1. Cari target session jika ada id real
    const targetSession = bookedSessions.find(
      (s) => s.date === effectiveDateKey && (s.waktu === timeToRemove || s.waktu.includes(timeToRemove))
    )

    // Guard: Admin tidak berwenang menghapus slot jadwal konsultasi yang dibuka mandiri oleh psikolog
    const isPsikologSlot =
      targetSession &&
      ((targetSession.tipe_jadwal || "").toUpperCase() === "KONSULTASI" ||
        (!targetSession.layanan?.toLowerCase().includes("asesmen") &&
          Boolean(targetSession.psikolog) &&
          targetSession.psikolog !== "Admin Asesmen" &&
          targetSession.psikolog !== "Asesor Klinis Empathika" &&
          targetSession.psikolog !== "Belum Ditentukan"))

    if (
      isPsikologSlot &&
      (targetSession.isAvailableSlot ||
        targetSession.status === "Tersedia" ||
        !targetSession.namaKlien ||
        targetSession.namaKlien.trim().toLowerCase() === "tersedia")
    ) {
      triggerToast(
        "Slot jadwal ini dibuka oleh psikolog. Admin tidak dapat menghapus slot psikolog karena hanya dapat dikelola mandiri oleh psikolog bersangkutan melalui portal mereka.",
        "danger"
      )
      return
    }

    // 2. Optimistic update: hapus dari state lokal bookedSessions
    setBookedSessions((prev) =>
      prev.filter(
        (s) => !(s.date === effectiveDateKey && (s.waktu === timeToRemove || s.waktu.includes(timeToRemove)))
      )
    )

    // 3. Bersihkan dari localStorage
    try {
      const raw = localStorage.getItem("empathika_custom_jadwal_slots")
      if (raw) {
        const currentList = JSON.parse(raw)
        const updated = currentList.filter(
          (s: any) =>
            !(
              s.tanggal === effectiveDateKey &&
              ((s.label_waktu && s.label_waktu.includes(timeToRemove)) ||
                (s.jam_mulai && timeToRemove.startsWith(s.jam_mulai.substring(0, 5))))
            )
        )
        localStorage.setItem("empathika_custom_jadwal_slots", JSON.stringify(updated))
        window.dispatchEvent(new Event("storage"))
      }
    } catch { }

    // 4. Jika ada id database asli, hapus dari backend
    if (
      targetSession &&
      targetSession.id &&
      !targetSession.id.startsWith("slot_asesmen_") &&
      !targetSession.id.startsWith("ab_") &&
      !targetSession.id.startsWith("slot-admin-")
    ) {
      try {
        await adminService.deleteJadwalSlot(targetSession.id)
      } catch (err: any) {
        console.warn("Gagal hapus slot dari DB:", err?.message)
      }
    }

    triggerToast(`Slot jam ${timeToRemove} berhasil dihapus dari jadwal.`, "success")
    await fetchJadwalData()
  }

  return {
    // ── Dates & Filtering ──
    date,
    datePickerValue,
    formattedSelectedDate,
    formattedDate,
    dateInputRef,
    handleSelectDate,
    selectedLayanan,
    selectedStatus,
    isLayananDropdownOpen,
    setIsLayananDropdownOpen,
    handleLayananChange,
    handleStatusChange,
    layananOptions,
    matchLayanan,

    // ── Stats & Today's Sessions ──
    stats,
    today,
    todaySessions,
    filteredTodaySessions,
    nearestSession,
    nearestSessions,
    activeMenuId,
    setActiveMenuId,

    // ── Weekly Schedule Grid ──
    weekRangeTitle,
    weekDays,
    currentWeekAllSessions,
    canGoPrevWeek,
    isCurrentWeek,
    goToCurrentWeek,
    goToPrevWeek,
    goToNextWeek,
    handleSelectWeeklySession,

    // ── Slot Booking ──
    bookedSessions,
    bookingSuccessMsg,
    handleBooking,
    handleRemoveWeeklySlot,

    // ── Modals & Actions ──
    isModalOpen,
    setIsModalOpen,
    handleModalSuccess,
    selectedDetailSession,
    setSelectedDetailSession,
    sessionToCancel,
    setSessionToCancel,
    sessionToReschedule,
    setSessionToReschedule,
    handleCancelSession,
    handleConfirmReschedule,
    handleMarkCompleted,
    handleCopyWhatsAppMessage,
    handleCopyWhatsAppPsikologMessage,

    // ── Toast & Loading State ──
    actionToast,
    isLoading,
  }
}

