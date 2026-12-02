"use client"

import { useState, useEffect } from "react"
import { ClientSessionToday } from "@/features/konseling/types"
import {
  getWhatsAppUrl,
  getWhatsAppPsikologUrl,
  getWhatsAppPsikologCancelUrl,
  formatWhatsAppPsikologCancellation,
  getWhatsAppClientRescheduleUrl,
  getWhatsAppPsikologRescheduleUrl,
  parseTimeRangeMinutes,
} from "@/features/konseling/data/jadwalAdminData"
import { AdminStatusBadge } from "@/components/shared/AdminStatusBadge"
import ModalInvoice from "./ModalInvoice"
import { canCancelSession, canRescheduleSession } from "@/features/konseling/utils/cancellationSync"
import {
  FileText,
  X,
  Phone,
  MessageCircle,
  ExternalLink,
  Copy,
  Receipt,
  Clock,
  Calendar,
  AlertCircle,
  Info,
  CalendarClock,
  Star,
  Check,
  Loader2,
} from "lucide-react"
import { testimoniService } from "@/services/testimoni.service"
import { isAsesmenSession } from "@/features/konseling/utils/scheduleSyncHelpers"

interface ModalDetailSesiKlienProps {
  session: ClientSessionToday | null
  onClose: () => void
  onCancelClick: (session: ClientSessionToday) => void
  onRescheduleClick?: (session: ClientSessionToday) => void
  onMarkCompleted: (id: string, namaKlien: string) => void
  onCopyWhatsApp: (session: ClientSessionToday) => void
  onCopyWhatsAppPsikolog?: (session: ClientSessionToday) => void
  isReadOnly?: boolean
  isPsikologPortal?: boolean
}

export default function ModalDetailSesiKlien({
  session,
  onClose,
  onCancelClick,
  onRescheduleClick,
  onMarkCompleted,
  onCopyWhatsApp,
  onCopyWhatsAppPsikolog,
  isReadOnly = false,
  isPsikologPortal = false,
}: ModalDetailSesiKlienProps) {
  const [showInvoice, setShowInvoice] = useState(false)
  const [isGeneratingTestimoni, setIsGeneratingTestimoni] = useState(false)
  const [testimoniLink, setTestimoniLink] = useState<string | null>(null)
  const [testimoniCopied, setTestimoniCopied] = useState(false)
  const [testimoniError, setTestimoniError] = useState<string | null>(null)

  useEffect(() => {
    setTestimoniLink(null)
    setTestimoniError(null)
    setTestimoniCopied(false)
    setIsGeneratingTestimoni(false)
  }, [session?.id])

  if (!session) return null

  // Apakah sesi memiliki transaksi yang bisa dibuatkan invoice
  const canShowInvoice = !!session.idTransaksi && session.isPaid

  // Label status kirim invoice
  const invoiceBadge = (() => {
    if (!session.isPaid) return null
    if (!session.idTransaksi) return null
    if (session.invoiceStatus === "DIKIRIM") return { label: "Invoice Dikirim", cls: "text-emerald-700 bg-emerald-50 border-emerald-200" }
    if (session.invoiceStatus === "GAGAL") return { label: "Kirim Gagal", cls: "text-red-700 bg-red-50 border-red-200" }
    if (session.hasInvoice) return { label: "Invoice Ada", cls: "text-blue-700 bg-blue-50 border-blue-200" }
    return { label: "Belum Ada Invoice", cls: "text-gray-500 bg-gray-50 border-gray-200" }
  })()
  // Validasi status sesi
  const sessionDate = session.date || session.tanggal || ""
  const isCancelled = session.status === "Dibatalkan" || session.status === "Dibatalkan (Refund)"
  const isRescheduled = session.status === "Reschedule"
  const isAsesmenService = isAsesmenSession({
    tipe_jadwal: (session as any).tipe_jadwal,
    layanan: session.layanan,
  })

  // Hitung apakah sesi sudah lewat waktunya secara riil
  const now = new Date()
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
  const { endMinutes } = parseTimeRangeMinutes(session.waktu)
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const isPastTime =
    Boolean(sessionDate && sessionDate < todayKey) ||
    Boolean(sessionDate && sessionDate === todayKey && endMinutes > 0 && currentMinutes >= endMinutes)

  const isCompleted = session.status === "Selesai" || (session.status as string) === "COMPLETED" || (!isCancelled && !isRescheduled && isPastTime)
  const displayStatus = isCompleted ? "Selesai" : session.status

  // Aturan Bisnis: Batas maksimal Reschedule adalah H-3 jam sebelum jam mulai sesi
  const isRescheduleAllowed = canRescheduleSession(sessionDate, session.waktu)
  const isCancellable = !isCompleted && !isCancelled && canCancelSession(sessionDate)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs font-poppins animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 sm:p-7 flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-[#561269] flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-gray-900 tracking-tight">
                Detail Sesi Klien
              </h3>
              <p className="text-xs text-gray-500">
                Informasi jadwal dan sesi konseling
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

        {/* Body */}
        <div className="space-y-4 text-xs sm:text-sm">
          {/* Card Klien */}
          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-2.5 overflow-hidden">
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Klien</p>
              <p className="text-base font-extrabold text-gray-900 mt-0.5 truncate">
                {session.namaKlien}
              </p>
            </div>

            {(() => {
              const displayContact = session.kontak || "-"
              const sessionWithContact = { ...session, kontak: displayContact }
              return (
                <div className="pt-3 border-t border-gray-200/70 space-y-2.5">
                  {/* Baris Informasi Nomor WhatsApp / Kontak */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#1C5E24] flex items-center justify-center shrink-0 border border-emerald-200">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-[10px] font-medium text-gray-400 leading-none">
                        No. WhatsApp / Kontak
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-gray-900 mt-1 break-all tracking-wide select-all leading-tight">
                        {displayContact}
                      </span>
                    </div>
                  </div>

                  {/* Baris Tombol Aksi: WhatsApp & Salin Template */}
                  {session.status !== "Selesai" && !isCancelled ? (
                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                      {isRescheduled ? (
                        <a
                          href={getWhatsAppClientRescheduleUrl(sessionWithContact)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer max-w-full"
                          title="Buka WhatsApp Klien dengan rincian jadwal reschedule baru"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Info Reschedule (WA)</span>
                          <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                        </a>
                      ) : (
                        <a
                          href={getWhatsAppUrl(sessionWithContact)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer max-w-full"
                          title="Buka WhatsApp Klien dengan rincian jadwal otomatis"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Chat WA</span>
                          <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onCopyWhatsApp(sessionWithContact)}
                        className="px-3 py-1.5 rounded-full border border-gray-300 hover:bg-gray-100 bg-white text-gray-700 text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer shrink-0"
                        title="Salin Rincian Pesan WA ke Clipboard"
                      >
                        <Copy className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                        <span>Salin</span>
                      </button>
                    </div>
                  ) : session.status === "Selesai" ? (
                    <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full whitespace-nowrap inline-block">
                      Sesi telah selesai
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-red-600 bg-red-50 border border-red-200 px-3 py-1 rounded-full whitespace-nowrap inline-block">
                      Sesi dibatalkan
                    </span>
                  )}
                </div>
              )
            })()}
          </div>

          {/* Tanggal Sesi (jika tersedia) */}
          {session.date && (
            <div className="flex items-center justify-between p-3 bg-purple-50/50 rounded-xl border border-purple-100">
              <span className="font-semibold text-gray-700 text-xs flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#561269]" />
                Tanggal Pelaksanaan:
              </span>
              <span className="font-bold text-[#561269] text-xs">
                {session.date}
              </span>
            </div>
          )}

          {/* Grid Info Sesi */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-purple-50/50 rounded-xl border border-purple-100 overflow-hidden">
              <p className="text-[11px] font-semibold text-gray-500">Layanan</p>
              <p className="font-bold text-gray-900 mt-1 break-words">{session.layanan}</p>
            </div>
            <div className="p-3 bg-purple-50/50 rounded-xl border border-purple-100 flex flex-col justify-between overflow-hidden">
              {(() => {
                const isAsesmen =
                  (session.layanan && session.layanan.toLowerCase().includes("asesmen")) ||
                  !session.psikolog ||
                  session.psikolog === "Belum Ditentukan" ||
                  session.psikolog === "Admin Asesmen"
                return (
                  <>
                    <div>
                      <p className="text-[11px] font-semibold text-gray-500">Psikolog Bertugas</p>
                      <p className="font-bold text-gray-900 mt-1 break-words">
                        {isAsesmen ? <span className="text-gray-400 font-semibold text-sm">-</span> : session.psikolog}
                      </p>
                    </div>
                    {!isReadOnly && !isPsikologPortal && !isAsesmen && !isCompleted && !isCancelled && !isRescheduled && (
                      <div className="mt-2 pt-1.5 border-t border-purple-200/50 flex items-center gap-2 flex-wrap">
                        <a
                          href={getWhatsAppPsikologUrl(session)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer max-w-full"
                          title={`Buka WhatsApp ${session.psikolog} dengan rincian jadwal otomatis`}
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Chat WA</span>
                          <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                        </a>
                        {onCopyWhatsAppPsikolog && (
                          <button
                            type="button"
                            onClick={() => onCopyWhatsAppPsikolog(session)}
                            className="px-3 py-1.5 rounded-full border border-gray-300 hover:bg-gray-100 bg-white text-gray-700 text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer shrink-0"
                            title="Salin Rincian Pesan WA ke Clipboard"
                          >
                            <Copy className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                            <span>Salin</span>
                          </button>
                        )}
                      </div>
                    )}
                    {!isReadOnly && !isPsikologPortal && !isAsesmen && isRescheduled && (
                      <div className="mt-2 pt-1.5 border-t border-amber-200/50 flex items-center gap-2 flex-wrap">
                        <a
                          href={getWhatsAppPsikologRescheduleUrl(session)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer max-w-full"
                          title={`Buka WhatsApp ${session.psikolog} dengan rincian jadwal reschedule baru`}
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Info Reschedule (WA)</span>
                          <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                        </a>
                      </div>
                    )}
                    {!isReadOnly && !isPsikologPortal && !isAsesmen && isCancelled && (
                      <div className="mt-2 pt-1.5 border-t border-rose-200/50 flex items-center gap-2 flex-wrap">
                        <a
                          href={getWhatsAppPsikologCancelUrl(session)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer max-w-full"
                          title={`Kirim pemberitahuan pembatalan sesi ke ${session.psikolog} via WhatsApp`}
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Info Batal (WA)</span>
                          <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            const text = formatWhatsAppPsikologCancellation(session)
                            navigator.clipboard.writeText(text)
                            alert("Template pesan pembatalan untuk psikolog berhasil disalin ke clipboard!")
                          }}
                          className="px-3 py-1.5 rounded-full border border-gray-300 hover:bg-gray-100 bg-white text-gray-700 text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer shrink-0"
                          title="Salin Template Pesan Pembatalan untuk Psikolog"
                        >
                          <Copy className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                          <span>Salin</span>
                        </button>
                      </div>
                    )}
                  </>
                )
              })()}
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
              <p className="text-[11px] font-semibold text-gray-500">Waktu Sesi</p>
              <p className="font-bold text-gray-900 mt-1">{session.waktu} WIB</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
              <p className="text-[11px] font-semibold text-gray-500">Metode</p>
              <p className="font-bold text-[#561269] mt-1">{session.tipe}</p>
            </div>
          </div>

          {/* Catatan / Keluhan */}
          {session.catatan && (
            <div className="p-3.5 bg-amber-50/40 rounded-xl border border-amber-200/60">
              <p className="text-[11px] font-bold text-amber-900 uppercase tracking-wider mb-1">
                Catatan / Keluhan Awal
              </p>
              <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">
                {session.catatan}
              </p>
            </div>
          )}

          {/* Batas Refund & Status Pembayaran */}
          <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/70 space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-amber-900">Batas Pengajuan Refund (H-3 Jam):</span>
              <span className="font-bold text-amber-950">
                {session.refundDeadline
                  ? new Date(session.refundDeadline).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }) + " WIB"
                  : "Maksimal 3 jam sebelum sesi"}
              </span>
            </div>
            {session.canRefund ? (
              <p className="text-[10px] text-emerald-700 font-medium">
                ✓ Sesi ini masih dapat diajukan refund (kebijakan batas pengajuan maksimal H-3 jam).
              </p>
            ) : (
              <p className="text-[10px] text-red-600 font-medium">
                {session.isRefunded || session.status === "Dibatalkan (Refund)"
                  ? "Sesi ini telah direfund sebelumnya."
                  : session.status === "Selesai"
                    ? "Sesi telah selesai."
                    : session.isPastH1
                      ? "Sudah melewati batas pengajuan refund (maksimal H-3 jam sebelum sesi)."
                      : "Sesi belum memenuhi syarat refund."}
              </p>
            )}
          </div>

          {/* Status Sesi */}
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
            <span className="font-semibold text-gray-700">Status Saat Ini:</span>
            <AdminStatusBadge
              variant={
                displayStatus === "Selesai"
                  ? "success"
                  : displayStatus === "Segera Dimulai"
                    ? "info"
                    : displayStatus === "Sedang Berlangsung"
                      ? "danger"
                      : isRescheduled
                        ? "warning"
                        : isCancelled
                          ? "danger"
                          : "warning"
              }
              className="w-40"
            >
              {displayStatus}
            </AdminStatusBadge>
          </div>

          {/* Invoice Status Info */}
          {session.isPaid && session.idTransaksi && (
            <div className="flex items-center justify-between p-3 bg-blue-50/50 rounded-xl border border-blue-100">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="text-xs font-semibold text-blue-800">Invoice WhatsApp</span>
              </div>
              <div className="flex items-center gap-2">
                {invoiceBadge && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${invoiceBadge.cls}`}>
                    {invoiceBadge.label}
                  </span>
                )}
                {session.invoiceSentAt && (
                  <span className="flex items-center gap-1 text-[10px] text-gray-400">
                    <Clock className="w-3 h-3" />
                    {new Date(session.invoiceSentAt).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Informasi Kebijakan Reschedule (Maksimal H-3 Jam) */}
          {!isCancelled && !isCompleted && (
            isRescheduleAllowed ? (
              <div className="flex items-start gap-2.5 text-[11px] text-amber-950 bg-amber-50/90 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Kebijakan Reschedule (Maksimal H-3 Jam):</strong> Sesi ini masih dapat dijadwalkan ulang (reschedule) karena waktu pelaksanaan lebih dari 3 jam dari sekarang.
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 text-[11px] text-gray-700 bg-gray-50 border border-gray-200 rounded-xl p-3 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-gray-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Batas Waktu Reschedule Terlewati:</strong> Sesi kurang dari 3 jam sebelum jadwal pelaksanaan tidak dapat di-reschedule lagi (kebijakan maksimal H-3 jam).
                </span>
              </div>
            )
          )}
        </div>

        {/* Footer Modal */}
        <div className="flex items-center justify-end gap-2.5 pt-5 mt-5 border-t border-gray-100 flex-wrap">
          {/* Tombol Kirim Info Batal ke Tenaga Ahli (Psikolog) jika status dibatalkan (Hanya untuk Admin Portal) */}
          {isCancelled && !isPsikologPortal && !isReadOnly && (
            <a
              href={getWhatsAppPsikologCancelUrl(session)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 text-xs font-bold transition cursor-pointer"
              title="Kirim template pesan pembatalan ke tenaga ahli via WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
              <span>Info Batal ke Tenaga Ahli (WA)</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-80" />
            </a>
          )}

          {/* Tombol Kirim Info Reschedule ke Tenaga Ahli jika status Reschedule (Hanya untuk Admin Portal) */}
          {isRescheduled && !isPsikologPortal && !isReadOnly && (
            <a
              href={getWhatsAppPsikologRescheduleUrl(session)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-amber-200 text-amber-800 bg-amber-50 hover:bg-amber-100 text-xs font-bold transition cursor-pointer"
              title="Kirim template pesan reschedule ke tenaga ahli via WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
              <span>Info Reschedule ke Tenaga Ahli (WA)</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-80" />
            </a>
          )}

          {/* Tombol Lihat Invoice */}
          {session.idTransaksi && (
            <button
              type="button"
              onClick={() => setShowInvoice(true)}
              disabled={!canShowInvoice}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition ${canShowInvoice
                ? "border border-blue-200 text-blue-700 hover:bg-blue-50 cursor-pointer"
                : "border border-gray-200 text-gray-400 bg-gray-50 cursor-not-allowed"
                }`}
              title={canShowInvoice ? "Lihat dan kirim invoice via WhatsApp" : "Invoice hanya tersedia untuk transaksi yang sudah lunas"}
            >
              <Receipt className="w-3.5 h-3.5" />
              Lihat Invoice
            </button>
          )}

          {/* Tombol Kirim Link Testimoni: Hanya untuk Admin pada sesi Konsultasi (bukan Asesmen) yang sudah Selesai */}
          {!isPsikologPortal && !isAsesmenService && isCompleted && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {!testimoniLink ? (
                <button
                  type="button"
                  disabled={isGeneratingTestimoni}
                  onClick={async () => {
                    try {
                      setIsGeneratingTestimoni(true)
                      setTestimoniError(null)
                      const res = await testimoniService.generateLink(session.bookingId || session.id)
                      const origin = typeof window !== "undefined" ? window.location.origin : ""
                      const url = `${origin}/testimoni/${res.data.token}`
                      setTestimoniLink(url)
                    } catch (err: any) {
                      setTestimoniError(err?.response?.data?.message || "Gagal membuat tautan testimoni")
                    } finally {
                      setIsGeneratingTestimoni(false)
                    }
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-purple-200 text-[#561269] bg-purple-50 hover:bg-purple-100 text-xs font-bold transition shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
                  title="Generate dan kirim link testimoni ke klien"
                >
                  {isGeneratingTestimoni ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Memproses Link...</span>
                    </>
                  ) : (
                    <span>Kirim Link Testimoni</span>
                  )}
                </button>
              ) : (
                <div className="flex items-center gap-2 bg-purple-50/80 border border-purple-200 rounded-full px-3 py-1.5 animate-in fade-in">
                  <span className="text-[11px] font-semibold text-[#561269]">Link Testimoni Siap:</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(testimoniLink)
                        setTestimoniCopied(true)
                        setTimeout(() => setTestimoniCopied(false), 2500)
                      }
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-gray-700 hover:text-purple-700 border border-purple-200 text-[11px] font-bold shadow-2xs transition cursor-pointer"
                    title="Salin tautan ke clipboard"
                  >
                    {testimoniCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-purple-600" />
                        <span>Salin Link</span>
                      </>
                    )}
                  </button>

                  {/* Tombol Kirim WhatsApp ke Klien */}
                  {(() => {
                    const cleanPhone = (session.kontak || "").replace(/\D/g, "")
                    const waPhone = cleanPhone.startsWith("0") ? "62" + cleanPhone.slice(1) : cleanPhone
                    const waMessage = encodeURIComponent(
                      `Halo Kak ${session.namaKlien},\n\nTerima kasih telah mempercayakan sesi konseling bersama ${session.psikolog} di Empathika.\n\nKami sangat menghargai masukan dan cerita pengalaman Kakak. Mohon luangkan waktu 1 menit untuk memberikan ulasan dan rating pada tautan berikut:\n${testimoniLink}\n\nUlasan Kakak sangat berarti bagi kami. Salam hangat, Tim Empathika.`
                    )
                    const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${waMessage}` : `https://wa.me/?text=${waMessage}`

                    return (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition cursor-pointer"
                        title="Kirim link testimoni via WhatsApp ke klien"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>Kirim WA</span>
                        <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                      </a>
                    )
                  })()}
                </div>
              )}
              {testimoniError && (
                <span className="text-[10px] text-rose-600 font-medium">{testimoniError}</span>
              )}
            </div>
          )}

          {!isReadOnly && !isCompleted && !isCancelled && (
            <>
              {/* Tombol Reschedule: HANYA aktif jika waktu >= H-3 jam */}
              {onRescheduleClick && (
                <button
                  type="button"
                  onClick={() => onRescheduleClick(session)}
                  disabled={!isRescheduleAllowed}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition ${isRescheduleAllowed
                    ? "border border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 cursor-pointer shadow-2xs active:scale-95"
                    : "border border-gray-200 text-gray-400 bg-gray-50 cursor-not-allowed opacity-60"
                    }`}
                  title={
                    isRescheduleAllowed
                      ? "Pindahkan jadwal sesi ke tanggal & jam lain (Maksimal H-3 Jam)"
                      : "Reschedule tidak dapat dilakukan karena kurang dari 3 jam sebelum sesi"
                  }
                >
                  <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                  <span>{isRescheduleAllowed ? "Reschedule Sesi" : "Reschedule (Lewat H-3 Jam)"}</span>
                </button>
              )}

              {/* Tombol Batalkan Sesi: HANYA aktif jika maksimal H-1 hari (Hari H dinonaktifkan) */}
              <button
                type="button"
                onClick={() => onCancelClick(session)}
                disabled={!isCancellable}
                className={`px-4 py-2 rounded-full border text-xs font-bold transition ${isCancellable
                  ? "border-red-200 text-red-600 hover:bg-red-50 cursor-pointer shadow-2xs active:scale-95"
                  : "border-gray-200 text-gray-400 bg-gray-50 cursor-not-allowed opacity-60"
                  }`}
                title={
                  isCancellable
                    ? "Batalkan sesi konsultasi klien ini (Maksimal H-3 Jam)"
                    : "Sesi tidak dapat dibatalkan karena sudah melewati batas pengajuan maksimal H-3 jam"
                }
              >
                {isCancellable ? "Batalkan Sesi" : "Batal (< 3 Jam)"}
              </button>

              {/* Tombol Tandai Selesai */}
              <button
                type="button"
                onClick={() => onMarkCompleted(session.id, session.namaKlien)}
                className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
              >
                Tandai Selesai
              </button>
            </>
          )}

          {!isReadOnly && isCompleted && (
            <button
              type="button"
              disabled
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-400 border border-gray-200 text-xs font-bold cursor-not-allowed select-none opacity-80"
              title="Sesi ini telah selesai dan tidak dapat diubah lagi"
            >
              Sesi Selesai
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>

      {/* Modal Invoice (rendered outside main modal, z-[60]) */}
      {showInvoice && session.idTransaksi && (
        <ModalInvoice
          transaksiId={session.idTransaksi}
          namaKlien={session.namaKlien}
          isPaid={!!session.isPaid}
          onClose={() => setShowInvoice(false)}
        />
      )}
    </div>
  )
}

