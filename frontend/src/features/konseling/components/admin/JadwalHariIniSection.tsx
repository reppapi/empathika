"use client"

import { useRef, useMemo } from "react"
import { ClientSessionToday } from "@/features/konseling/types"
import {
  getWhatsAppUrl,
  getWhatsAppPsikologUrl,
  getWhatsAppPsikologCancelUrl,
  formatWhatsAppPsikologCancellation,
  getWhatsAppClientRescheduleUrl,
  getWhatsAppPsikologRescheduleUrl,
} from "@/features/konseling/data/jadwalAdminData"
import { canCancelSession, canRescheduleSession } from "@/features/konseling/utils/cancellationSync"
import { AdminStatusBadge } from "@/components/shared/AdminStatusBadge"
import {
  Clock,
  CheckCircle2,
  MoreVertical,
  Eye,
  XCircle,
  MessageCircle,
  ExternalLink,
  Copy,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

interface JadwalHariIniSectionProps {
  filteredTodaySessions: ClientSessionToday[]
  todaySessionsCount: number
  nearestSession: ClientSessionToday | null
  nearestSessions?: ClientSessionToday[]
  selectedLayanan: string
  formattedDate: string
  activeMenuId: string | null
  setActiveMenuId: (id: string | null) => void
  onSelectDetail: (session: ClientSessionToday) => void
  onSelectCancel: (session: ClientSessionToday) => void
  onSelectReschedule?: (session: ClientSessionToday) => void
  onMarkCompleted: (id: string, namaKlien: string) => void
  onCopyWhatsApp: (session: ClientSessionToday) => void
  onCopyWhatsAppPsikolog?: (session: ClientSessionToday) => void
  onResetFilter: () => void
  isReadOnly?: boolean
  isLoading?: boolean
}

export default function JadwalHariIniSection({
  filteredTodaySessions,
  todaySessionsCount,
  nearestSession,
  nearestSessions,
  selectedLayanan,
  formattedDate,
  activeMenuId,
  setActiveMenuId,
  onSelectDetail,
  onSelectCancel,
  onSelectReschedule,
  onMarkCompleted,
  onCopyWhatsApp,
  onCopyWhatsAppPsikolog,
  onResetFilter,
  isReadOnly = false,
  isLoading = false,
}: JadwalHariIniSectionProps) {
  const parallelScrollRef = useRef<HTMLDivElement>(null)
  const activeNearestList: ClientSessionToday[] = useMemo(() => {
    const rawList =
      nearestSessions && nearestSessions.length > 0
        ? nearestSessions
        : nearestSession
          ? [nearestSession]
          : []
    return rawList.filter((s) => {
      if (!s) return false
      const st = (s.status || "").toLowerCase()
      return (
        st !== "reschedule" &&
        st !== "dibatalkan" &&
        !st.includes("refund") &&
        st !== "cancelled" &&
        st !== "selesai" &&
        st !== "completed"
      )
    })
  }, [nearestSessions, nearestSession])
  const isToday = useMemo(() => {
    const now = new Date()
    const todayStr = `${now.getDate().toString().padStart(2, "0")}/${(now.getMonth() + 1).toString().padStart(2, "0")}/${now.getFullYear()}`
    return formattedDate === todayStr
  }, [formattedDate])

  return (
    <div className="mt-4 flex flex-col gap-4 font-poppins">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-gray-900 mb-0.5">
            {isToday ? "Sesi Klien Hari Ini" : `Sesi Klien (${formattedDate})`}
          </h2>
          <p className="text-sm text-gray-500">
            {isToday
              ? "Jadwal sesi klien dalam satu hari, diutamakan waktu terdekat yang akan datang."
              : `Jadwal sesi klien untuk tanggal terpilih (${formattedDate}).`}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-100 text-[#561269] text-xs font-semibold self-start sm:self-auto shadow-xs">
          <Clock className="w-3.5 h-3.5" />
          {isToday ? `Hari Ini • ${formattedDate}` : `Tanggal Terpilih • ${formattedDate}`}
        </span>
      </div>

      {/* Card Highlight: Sesi Terdekat Berikutnya */}
      {isLoading && activeNearestList.length === 0 ? (
        <div className="bg-purple-50/40 border border-purple-200/50 rounded-2xl p-4 sm:p-5 animate-pulse flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-200/60" />
            <div className="flex flex-col gap-2">
              <div className="h-4 w-32 bg-purple-200/50 rounded-md" />
              <div className="h-5 w-48 bg-purple-200/40 rounded-md" />
            </div>
          </div>
          <div className="h-8 w-28 bg-purple-200/40 rounded-lg" />
        </div>
      ) : activeNearestList.length > 1 ? (
        <div className="bg-gradient-to-r from-purple-50 via-[#FAF4FC] to-purple-50 border-2 border-[#561269]/40 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-200/60 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#561269] text-white flex items-center justify-center shrink-0 shadow-sm">
                <Clock className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#561269] text-white text-[10px] font-bold uppercase tracking-wider">
                    {activeNearestList.length} Sesi Bersamaan
                  </span>
                  <span className="text-sm font-extrabold text-purple-900">
                    {activeNearestList[0].waktu}
                  </span>
                </div>
                <p className="text-xs text-gray-600 mt-0.5">
                  Terdapat {activeNearestList.length} sesi konsultasi berjalan di jam yang sama dari psikolog berbeda.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-[11px] font-semibold text-[#561269] bg-purple-100/90 px-3 py-1 rounded-full border border-purple-200">
                Jadwal Paralel Hari Ini
              </span>
              {activeNearestList.length > 2 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => parallelScrollRef.current?.scrollBy({ left: -360, behavior: "smooth" })}
                    className="p-1.5 rounded-lg bg-white/90 border border-purple-200 hover:bg-purple-100 text-[#561269] transition shadow-2xs cursor-pointer"
                    title="Geser sesi ke kiri"
                    aria-label="Geser ke kiri"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => parallelScrollRef.current?.scrollBy({ left: 360, behavior: "smooth" })}
                    className="p-1.5 rounded-lg bg-white/90 border border-purple-200 hover:bg-purple-100 text-[#561269] transition shadow-2xs cursor-pointer"
                    title="Geser sesi ke kanan"
                    aria-label="Geser ke kanan"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div
            ref={parallelScrollRef}
            className="flex gap-3.5 overflow-x-auto pb-2.5 pt-0.5 px-0.5 admin-table-scrollbar scroll-smooth"
          >
            {activeNearestList.map((session) => (
              <div
                key={session.id}
                className={`bg-white/95 border border-purple-200/90 rounded-xl p-3.5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-3 shrink-0 ${
                  activeNearestList.length === 2
                    ? "w-full md:w-[calc(50%-7px)] min-w-[300px]"
                    : "w-[330px] sm:w-[370px] md:w-[400px]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-bold text-[#561269] bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100">
                      {session.psikolog}
                    </span>
                    <span className="text-[11px] font-semibold text-gray-600">
                      {session.tipe}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-gray-900 leading-snug">
                    {session.namaKlien}
                  </h4>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {session.layanan}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between pt-2.5 border-t border-gray-100 gap-2">
                  <AdminStatusBadge
                    variant={
                      session.status === "Selesai"
                        ? "success"
                        : session.status === "Segera Dimulai"
                          ? "info"
                          : session.status === "Sedang Berlangsung"
                            ? "danger"
                            : session.status === "Dibatalkan"
                              ? "neutral"
                              : "warning"
                    }
                    className="w-36 text-center"
                  >
                    {session.status}
                  </AdminStatusBadge>

                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => onSelectDetail(session)}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-purple-200 text-[#561269] hover:bg-purple-100/60 transition cursor-pointer"
                    >
                      Detail
                    </button>
                    {session.kontak && (
                      <div className="flex items-center gap-1">
                        <a
                          href={getWhatsAppUrl(session)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-white flex items-center gap-1 transition shadow-2xs active:scale-95 cursor-pointer whitespace-nowrap"
                          title="Hubungi klien via WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => onCopyWhatsApp(session)}
                          className="p-1.5 rounded-lg border border-purple-200 text-gray-600 hover:text-[#561269] hover:bg-purple-100/60 transition cursor-pointer"
                          title="Salin Pesan WA"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : activeNearestList.length === 1 ? (
        (() => {
          const single = activeNearestList[0]
          return (
            <div className="bg-gradient-to-r from-purple-50 via-[#FAF4FC] to-purple-50 border-2 border-[#561269]/30 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#561269] text-white flex items-center justify-center shrink-0 shadow-md">
                  <Clock className="w-6 h-6 animate-pulse" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#561269] text-white text-[10px] font-bold uppercase tracking-wider">
                      Sesi Terdekat Berikutnya
                    </span>
                    <span className="text-xs font-bold text-purple-900">
                      {single.waktu}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-gray-900 mt-1">
                    {single.namaKlien}
                  </h3>
                  <p className="text-xs text-gray-600">
                    {single.layanan} • {single.psikolog} •{" "}
                    <span className="font-semibold text-[#561269]">{single.tipe}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                <AdminStatusBadge
                  variant={
                    single.status === "Selesai"
                      ? "success"
                      : single.status === "Segera Dimulai"
                        ? "info"
                        : single.status === "Sedang Berlangsung"
                          ? "danger"
                          : single.status === "Dibatalkan"
                            ? "neutral"
                            : "warning"
                  }
                  className="w-44"
                >
                  {single.status}
                </AdminStatusBadge>
                <button
                  type="button"
                  onClick={() => onSelectDetail(single)}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg border border-purple-200 text-[#561269] hover:bg-purple-100/60 transition cursor-pointer"
                >
                  Detail
                </button>
                {single.kontak && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={getWhatsAppUrl(single)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-white flex items-center gap-1.5 transition shadow-2xs active:scale-95 cursor-pointer whitespace-nowrap"
                      title="Hubungi klien via WhatsApp dengan rincian jadwal"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Chat WA</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onCopyWhatsApp(single)}
                      className="p-1.5 rounded-lg border border-purple-200 text-gray-600 hover:text-[#561269] hover:bg-purple-100/60 transition cursor-pointer"
                      title="Salin Pesan WA"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })()
      ) : (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-800 text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            {isToday
              ? "Semua sesi klien untuk hari ini telah selesai atau belum ada jadwal mendesak lainnya."
              : `Semua sesi klien untuk tanggal ${formattedDate} telah selesai atau belum ada jadwal mendesak lainnya.`}
          </span>
        </div>
      )}

      {/* Tabel Sesi Klien dalam Satu Hari */}
      <div
        className={`overflow-x-auto rounded-2xl border border-gray-200/80 bg-white admin-table-scrollbar ${todaySessionsCount > 3 ? "max-h-[380px] overflow-y-auto" : ""
          }`}
      >
        <table className="w-full text-left border-collapse min-w-[880px]">
          <thead className="sticky top-0 z-10 bg-[#D3C4D8] biro-table-header">
            <tr className="bg-[#D3C4D8] text-gray-800 text-xs sm:text-sm font-bold biro-table-header">
              <th className="py-4 px-6 font-bold min-w-[140px] sticky top-0 bg-[#D3C4D8] biro-table-header z-10">Waktu Sesi</th>
              <th className="py-4 px-6 font-bold min-w-[130px] sticky top-0 bg-[#D3C4D8] biro-table-header z-10">Nama Klien</th>
              <th className="py-4 px-6 font-bold min-w-[160px] sticky top-0 bg-[#D3C4D8] biro-table-header z-10">Psikolog</th>
              <th className="py-4 px-6 font-bold min-w-[170px] sticky top-0 bg-[#D3C4D8] biro-table-header z-10">Layanan</th>
              <th className="py-4 px-6 font-bold min-w-[180px] sticky top-0 bg-[#D3C4D8] biro-table-header z-10">Tipe & Status</th>
              <th className="py-4 px-4 font-bold text-center sticky top-0 bg-[#D3C4D8] biro-table-header z-10 w-24">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-xs sm:text-sm">
            {isLoading && filteredTodaySessions.length === 0 ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={`skeleton-${i}`} className="animate-pulse">
                  <td className="py-4 px-6">
                    <div className="h-4 w-24 bg-gray-200/80 rounded mb-1.5" />
                    <div className="h-3 w-14 bg-gray-100 rounded" />
                  </td>
                  <td className="py-4 px-6">
                    <div className="h-4 w-28 bg-gray-200/80 rounded mb-1.5" />
                    <div className="h-3 w-16 bg-gray-100 rounded" />
                  </td>
                  <td className="py-4 px-6">
                    <div className="h-4 w-32 bg-gray-200/80 rounded" />
                  </td>
                  <td className="py-4 px-6">
                    <div className="h-4 w-28 bg-gray-200/80 rounded" />
                  </td>
                  <td className="py-4 px-6">
                    <div className="h-7 w-36 bg-gray-200/80 rounded-full" />
                  </td>
                  <td className="py-4 px-4 text-center">
                    <div className="h-6 w-6 bg-gray-200/80 rounded mx-auto" />
                  </td>
                </tr>
              ))
            ) : filteredTodaySessions.length > 0 ? (
              filteredTodaySessions.map((item, index) => {
                const isNearest = activeNearestList.some((s) => s.id === item.id)
                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${isNearest ? "bg-purple-50/60 hover:bg-purple-50/90" : "hover:bg-purple-50/40"
                      }`}
                  >
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        {isNearest && (
                          <span className="w-2 h-2 rounded-full bg-[#561269] animate-ping" />
                        )}
                        <p className={`font-bold ${isNearest ? "text-[#561269]" : "text-gray-900"}`}>
                          {item.waktu}
                        </p>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {isToday ? "Hari Ini" : formattedDate}
                      </p>
                    </td>
                    <td className="py-4 px-6 min-w-[130px]">
                      <p className="font-extrabold text-gray-900 whitespace-nowrap">{item.namaKlien}</p>
                      {item.kontak && (
                        <a
                          href={getWhatsAppUrl(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline mt-1 whitespace-nowrap transition cursor-pointer"
                          title={`Hubungi ${item.namaKlien} via WhatsApp (${item.kontak})`}
                        >
                          <MessageCircle className="w-3 h-3 text-[#25D366] shrink-0" />
                          <span>{item.kontak}</span>
                        </a>
                      )}
                    </td>
                    <td className="py-4 px-6 font-medium text-gray-700 min-w-[160px]">
                      {(() => {
                        const isAsesmen =
                          (item.layanan && item.layanan.toLowerCase().includes("asesmen")) ||
                          (item.tipe && item.tipe.toLowerCase().includes("asesmen")) ||
                          !item.psikolog ||
                          item.psikolog === "Belum Ditentukan" ||
                          item.psikolog === "Admin Asesmen" ||
                          item.psikolog === "Asesor Klinis Empathika"
                        if (isAsesmen) {
                          return <span className="text-gray-400 font-semibold text-sm">-</span>
                        }
                        return (
                          <div className="flex flex-col gap-1 items-start">
                            <span>{item.psikolog}</span>
                            {!isReadOnly && item.status !== "Selesai" && item.status !== "Dibatalkan" && item.status !== "Dibatalkan (Refund)" && item.status !== "Reschedule" && (
                              <a
                                href={getWhatsAppPsikologUrl(item)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-white bg-[#25D366] hover:bg-[#20ba5a] px-2 py-0.5 rounded-md transition-all shadow-2xs active:scale-95 cursor-pointer whitespace-nowrap mt-0.5"
                                title={`Chat WhatsApp ke ${item.psikolog}`}
                              >
                                <MessageCircle className="w-3.5 h-3.5 fill-current" />
                                <span>Chat WA</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                              </a>
                            )}
                            {!isReadOnly && (item.status === "Dibatalkan" || item.status === "Dibatalkan (Refund)") && (
                              <a
                                href={getWhatsAppPsikologCancelUrl(item)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-md transition-all shadow-2xs active:scale-95 cursor-pointer whitespace-nowrap mt-0.5"
                                title={`Kirim info pembatalan ke ${item.psikolog} via WhatsApp`}
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                                <span>Info Batal (WA)</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                              </a>
                            )}
                            {!isReadOnly && item.status === "Reschedule" && (
                              <a
                                href={getWhatsAppPsikologRescheduleUrl(item)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md transition-all shadow-2xs active:scale-95 cursor-pointer whitespace-nowrap mt-0.5"
                                title={`Kirim info reschedule ke ${item.psikolog} via WhatsApp`}
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                                <span>Info Reschedule (WA)</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                              </a>
                            )}
                          </div>
                        )
                      })()}
                    </td>
                    <td className="py-4 px-6 text-gray-700 capitalize font-medium min-w-[170px]">
                      {(() => {
                        const match = item.layanan.match(/^(.+?)\s+(.+?\([^)]+\))$/)
                        if (match) {
                          return (
                            <div className="flex flex-col leading-snug">
                              <span>{match[1]}</span>
                              <span className="whitespace-nowrap">{match[2]}</span>
                            </div>
                          )
                        }
                        return <span className="leading-snug">{item.layanan.replace(/\s+(\([^)]+\))/g, "\u00A0$1")}</span>
                      })()}
                    </td>
                    <td className="py-4 px-6 min-w-[180px]">
                      <p className="text-gray-900 font-medium mb-1">{item.tipe}</p>
                      <AdminStatusBadge
                        variant={
                          item.status === "Selesai"
                            ? "success"
                            : item.status === "Segera Dimulai"
                              ? "info"
                              : item.status === "Sedang Berlangsung"
                                ? "danger"
                                : item.status === "Reschedule"
                                  ? "warning"
                                  : item.status === "Dibatalkan" || item.status === "Dibatalkan (Refund)"
                                    ? "danger"
                                    : "warning"
                        }
                        className="w-44"
                      >
                        {item.status}
                      </AdminStatusBadge>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <div className="relative inline-block text-left">
                        <button
                          type="button"
                          onClick={() => setActiveMenuId(activeMenuId === item.id ? null : item.id)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-[#561269] hover:bg-purple-100/60 transition-colors cursor-pointer"
                          title="Pilihan Aksi"
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>

                        {activeMenuId === item.id && (
                          <>
                            <div
                              className="fixed inset-0 z-30"
                              onClick={() => setActiveMenuId(null)}
                            />
                            <div
                              className={`absolute right-0 w-52 rounded-2xl bg-white shadow-xl border border-gray-100 py-2 z-40 text-left transition-all ${index >= filteredTodaySessions.length - 2 ? "bottom-full mb-2" : "top-full mt-2"
                                }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectDetail(item)
                                  setActiveMenuId(null)
                                }}
                                className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-purple-50 hover:text-[#561269] flex items-center gap-2.5 transition-colors cursor-pointer"
                              >
                                <Eye className="w-4 h-4 text-purple-600 shrink-0" />
                                Lihat Detail
                              </button>

                              {item.kontak && item.status !== "Selesai" && item.status !== "Dibatalkan" && (
                                <>
                                  <a
                                    href={getWhatsAppUrl(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setActiveMenuId(null)}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                                    <span>Chat WA Klien</span>
                                    <ExternalLink className="w-3 h-3 ml-auto opacity-70" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onCopyWhatsApp(item)
                                      setActiveMenuId(null)
                                    }}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <Copy className="w-4 h-4 text-gray-500 shrink-0" />
                                    <span>Salin Pesan WA Klien</span>
                                  </button>
                                </>
                              )}

                              {!isReadOnly && item.status !== "Selesai" && item.status !== "Dibatalkan" && item.status !== "Dibatalkan (Refund)" && item.status !== "Reschedule" && (
                                <>
                                  <a
                                    href={getWhatsAppPsikologUrl(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setActiveMenuId(null)}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#561269] hover:bg-purple-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <MessageCircle className="w-4 h-4 text-[#561269] shrink-0" />
                                    <span>Ingatkan Psikolog (WA)</span>
                                    <ExternalLink className="w-3 h-3 ml-auto opacity-70" />
                                  </a>
                                  {onCopyWhatsAppPsikolog && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onCopyWhatsAppPsikolog(item)
                                        setActiveMenuId(null)
                                      }}
                                      className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                      <Copy className="w-4 h-4 text-gray-500 shrink-0" />
                                      <span>Salin Pengingat Psikolog</span>
                                    </button>
                                  )}
                                </>
                              )}

                              {!isReadOnly && (item.status === "Dibatalkan" || item.status === "Dibatalkan (Refund)") && (
                                <>
                                  <a
                                    href={getWhatsAppPsikologCancelUrl(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setActiveMenuId(null)}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                                    <span>Kirim Info Batal ke Tenaga Ahli (WA)</span>
                                    <ExternalLink className="w-3 h-3 ml-auto opacity-70" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const text = formatWhatsAppPsikologCancellation(item)
                                      navigator.clipboard.writeText(text)
                                      alert("Template pesan pembatalan untuk psikolog berhasil disalin ke clipboard!")
                                      setActiveMenuId(null)
                                    }}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <Copy className="w-4 h-4 text-gray-500 shrink-0" />
                                    <span>Salin Template Info Batal</span>
                                  </button>
                                </>
                              )}

                              {!isReadOnly && item.status === "Reschedule" && (
                                <>
                                  <a
                                    href={getWhatsAppPsikologRescheduleUrl(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setActiveMenuId(null)}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                                    <span>Info Reschedule ke Tenaga Ahli (WA)</span>
                                    <ExternalLink className="w-3 h-3 ml-auto opacity-70" />
                                  </a>
                                  {item.kontak && (
                                    <a
                                      href={getWhatsAppClientRescheduleUrl(item)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => setActiveMenuId(null)}
                                      className="w-full text-left px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                      <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                                      <span>Info Reschedule ke Klien (WA)</span>
                                      <ExternalLink className="w-3 h-3 ml-auto opacity-70" />
                                    </a>
                                  )}
                                </>
                              )}

                              {!isReadOnly && item.status !== "Selesai" && item.status !== "Dibatalkan" && item.status !== "Dibatalkan (Refund)" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onMarkCompleted(item.id, item.namaKlien)
                                    setActiveMenuId(null)
                                  }}
                                  className="w-full text-left px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  Tandai Selesai
                                </button>
                              )}

                              {!isReadOnly && item.status !== "Selesai" && item.status !== "Dibatalkan" && item.status !== "Dibatalkan (Refund)" && (
                                <>
                                  {/* Reschedule Button: H-3 Jam Limit */}
                                  {(() => {
                                    const canReschedule = canRescheduleSession(item.date || item.tanggal, item.waktu)
                                    if (!canReschedule) {
                                      return (
                                        <div
                                          className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-400 bg-gray-50 flex items-center gap-2.5 cursor-not-allowed border-t border-gray-100"
                                          title="Reschedule hanya dapat diajukan maksimal H-3 jam sebelum jadwal sesi dimulai"
                                        >
                                          <CalendarClock className="w-4 h-4 text-gray-400 shrink-0" />
                                          <span>Reschedule (Lewat H-3 Jam)</span>
                                        </div>
                                      )
                                    }
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (onSelectReschedule) onSelectReschedule(item)
                                          setActiveMenuId(null)
                                        }}
                                        className="w-full text-left px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 flex items-center gap-2.5 transition-colors cursor-pointer border-t border-gray-100"
                                      >
                                        <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
                                        <span>Reschedule Sesi (Maks H-3 Jam)</span>
                                      </button>
                                    )
                                  })()}

                                  {/* Batalkan Sesi Button (Hanya jika belum Hari H / H-1) */}
                                  {canCancelSession(item.tanggal || item.date) ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelectCancel(item)
                                        setActiveMenuId(null)
                                      }}
                                      className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer border-t border-gray-100"
                                    >
                                      <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                                      <span>Batalkan Sesi</span>
                                    </button>
                                  ) : (
                                    <div
                                      className="w-full text-left px-4 py-2 text-xs font-medium text-gray-400 bg-gray-50/50 flex items-center gap-2.5 cursor-not-allowed border-t border-gray-100"
                                      title="Sesi tidak dapat dibatalkan karena sudah melewati batas pengajuan maksimal H-3 jam"
                                    >
                                      <XCircle className="w-4 h-4 text-gray-300 shrink-0" />
                                      <span>Batal (&lt; 3 Jam)</span>
                                    </div>
                                  )}
                                </>
                              )}


                            </div>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <p className="text-sm font-semibold text-gray-600">
                    {selectedLayanan && selectedLayanan !== "Semua Layanan"
                      ? `Tidak ada jadwal sesi hari ini untuk layanan "${selectedLayanan}".`
                      : "Tidak ada jadwal sesi hari ini untuk konsultasi"}
                  </p>
                  {selectedLayanan !== "Semua Layanan" && (
                    <button
                      type="button"
                      onClick={onResetFilter}
                      className="mt-3 inline-flex items-center text-xs text-[#561269] font-bold hover:underline cursor-pointer"
                    >
                      Tampilkan semua layanan
                    </button>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
