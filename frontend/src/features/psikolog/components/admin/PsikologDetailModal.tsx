"use client"

import { useState } from "react"
import Image from "next/image"
import { TenagaAhli, StatusAkses } from "../../types"
import { AdminStatusBadge } from "@/components/shared/AdminStatusBadge"
import {
  X,
  Mail,
  Phone,
  AtSign, 
  Award,
  BookOpen,
  Quote,
  Calendar,
  CheckCircle2, 
  Lock,
  Edit,
  ShieldCheck,
  UserCheck,
  ClipboardCheck,
} from "lucide-react"
import GenerateActivationLinkButton from "./GenerateActivationLinkButton"
import { formatIndoPhoneWithPrefix } from "@/lib/utils"

interface PsikologDetailModalProps {
  isOpen: boolean
  onClose: () => void
  psikolog: TenagaAhli | null
  onEdit: (psikolog: TenagaAhli) => void
  onToggleAkses: (psikolog: TenagaAhli, newStatus: StatusAkses) => void
  onToggleReviewer?: (psikolog: TenagaAhli) => void
  onUpdated?: (next: {
    tokenAktivasi?: string | null
    tokenExpiredAt?: string | null
    accountAktif?: boolean
    activationUrl?: string | null
  }) => void
  onRefreshFromServer?: () => Promise<void>
}

export default function PsikologDetailModal({
  isOpen,
  onClose,
  psikolog,
  onEdit,
  onToggleAkses,
  onToggleReviewer,
  onUpdated,
  onRefreshFromServer,
}: PsikologDetailModalProps) {
  const [isCopied, setIsCopied] = useState(false)

  if (!isOpen || !psikolog) return null

  const isAktif = psikolog.statusAkses === "AKTIF"
  const isPsikolog = psikolog.kategori === "psikolog"

  const isTokenExpired = Boolean(
    psikolog.tokenExpiredAt && new Date(psikolog.tokenExpiredAt).getTime() < Date.now()
  )

  const formatExpiryDate = (dateStr?: string | null) => {
    if (!dateStr) return null
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return null
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    } catch {
      return null
    }
  }

  const activationUrl = psikolog.tokenAktivasi
    ? typeof window !== "undefined"
      ? `${window.location.origin}/set-password?token=${psikolog.tokenAktivasi}`
      : `https://empathika.id/set-password?token=${psikolog.tokenAktivasi}`
    : ""

  const handleCopyLink = () => {
    if (!activationUrl) return
    navigator.clipboard.writeText(activationUrl)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 2000)
  }

  const handleKirimWA = () => {
    const rawPhone = (psikolog.noTelepon || "").trim().replace(/[^0-9]/g, "")
    const waNumber = rawPhone
      ? rawPhone.startsWith("0")
        ? "62" + rawPhone.slice(1)
        : rawPhone.startsWith("62")
        ? rawPhone
        : "62" + rawPhone
      : ""

    const namaText = psikolog.nama?.trim() || "Tenaga Ahli"
    const katText =
      psikolog.kategori === "psikolog"
        ? "Psikolog Klinis"
        : psikolog.kategori === "konselor"
        ? "Konselor Kesehatan Mental"
        : "Peer Konselor"

    const pesan = activationUrl
      ? `Halo *${namaText}*, berikut adalah tautan resmi dari Tim Empathika untuk mengatur kata sandi atau mengaktifkan akun Tenaga Ahli (${katText}) Anda: 🌿\n\n` +
        `🔗 ${activationUrl}\n\n` +
        `Catatan: Tautan ini berlaku selama 3 hari demi keamanan akun Anda. Jangan bagikan tautan ini ke siapa pun.\n\n` +
        `Salam hangat,\n*Tim Empathika*`
      : `Halo *${namaText}*, kami dari Tim Empathika ingin menghubungi Anda terkait profil Tenaga Ahli (${katText}) Anda di platform Empathika. 🌿\n\n` +
        `Salam hangat,\n*Tim Empathika*`

    const waUrl = waNumber
      ? `https://wa.me/${waNumber}?text=${encodeURIComponent(pesan)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(pesan)}`

    window.open(waUrl, "_blank")
  }

  const initials = psikolog.nama
    ? psikolog.nama
        .split(" ")
        .map((n) => n[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "PS"

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 transition-all duration-300"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl rounded-[28px] bg-white shadow-2xl border border-gray-100 max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-gray-100 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-8 rounded-full bg-[#561269]" />
            <div>
              <h3 className="text-lg font-bold text-gray-900 leading-tight">
                Detail Tenaga Ahli
              </h3>
              <p className="text-xs text-gray-500">
                Informasi profil lengkap, kredensial legalitas, dan status hak akses web
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center transition active:scale-95 cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Konten Modal (Scrollable) */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-6 bg-[#FBFBFC]">
          {/* 1. Baris Profil Utama */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white border border-gray-200/80 shadow-xs">
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-purple-100 border border-purple-200 shrink-0 flex items-center justify-center shadow-xs">
                {psikolog.foto ? (
                  <Image src={psikolog.foto} alt={psikolog.nama} fill className="object-cover" />
                ) : ( 
                  <span className="text-xl sm:text-2xl font-black text-[#561269]">
                    {initials}
                  </span>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base sm:text-lg font-extrabold text-gray-900 leading-tight">
                    {psikolog.nama}
                  </h4>
                  <span className="rounded-full bg-purple-100 px-3 py-0.5 text-xs font-semibold text-[#561269] capitalize">
                    {psikolog.kategori.replace("-", " ")}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
                  {psikolog.spesialisasi}
                </p>
                <div className="flex items-center gap-3 text-xs text-gray-400 mt-1">
                  <span>Bergabung: {psikolog.tanggalBergabung || "Terdaftar"}</span>
                  <span>•</span>
                  <span>{psikolog.jumlahSesi || 0} Sesi Selesai</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose()
                onEdit(psikolog)
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white hover:bg-purple-50 hover:text-[#561269] hover:border-purple-200 px-4 py-2 text-xs font-bold text-gray-700 shadow-2xs transition active:scale-95 cursor-pointer self-start sm:self-auto"
            >
              <Edit className="w-3.5 h-3.5" />
              Edit Profil
            </button>
          </div>

          {/* 2. Kartu Pengaturan Hak Akses Web (Pemindahan tombol dari tabel) */}
          <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-50/70 to-white border border-purple-100 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#561269]" />
                  <h5 className="text-sm font-bold text-gray-900">
                    Status Hak Akses Web Psikolog
                  </h5>
                  <AdminStatusBadge variant={isAktif ? "success" : "neutral"} className="ml-1">
                    {isAktif ? "Akses Aktif" : "Akses Nonaktif"}
                  </AdminStatusBadge>
                </div>
                <p className="text-xs text-gray-500">
                  {isAktif
                    ? "Tenaga ahli saat ini diizinkan login ke portal web psikolog Empathika menggunakan kredensial email terdaftar."
                    : "Izin login web ditangguhkan. Tenaga ahli tidak dapat masuk ke sistem sampai akses diaktifkan kembali."}
                </p>
              </div>

              {/* Tombol Beri / Hapus Akses */}
              <button
                type="button"
                onClick={() => onToggleAkses(psikolog, isAktif ? "NONAKTIF" : "AKTIF")}
                className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer shrink-0 ${
                  isAktif
                    ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    : "bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 shadow-sm hover:shadow-md"
                }`}
              >
                {isAktif ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    Hapus Akses Web
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5" />
                    Beri Hak Akses Web
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 2.5 Kartu Pengaturan Wewenang Reviewer Asesmen Psikotes (dinonaktifkan sementara)
          <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-50/70 to-white border border-purple-100 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#561269]" />
                  <h5 className="text-sm font-bold text-gray-900">
                    Wewenang Reviewer Asesmen Psikotes
                  </h5>
                  <AdminStatusBadge
                    variant={Boolean(psikolog.isReviewerPsikotes) ? "success" : "neutral"}
                    className="ml-1"
                  >
                    {Boolean(psikolog.isReviewerPsikotes) ? "Reviewer Aktif" : "Non-Reviewer"}
                  </AdminStatusBadge>
                </div>
                <p className="text-xs text-gray-500">
                  {Boolean(psikolog.isReviewerPsikotes)
                    ? "Psikolog ini memiliki hak klinis untuk mengambil antrean telaah, mengisi interpretasi, dan menerbitkan laporan resmi asesmen psikotes."
                    : "Psikolog konseling biasa. Tidak memiliki hak untuk mengambil antrean telaah atau menerbitkan laporan psikotes."}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleReviewer && onToggleReviewer(psikolog)}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer ${
                    Boolean(psikolog.isReviewerPsikotes) ? "bg-[#561269]" : "bg-gray-200"
                  }`}
                  title={
                    Boolean(psikolog.isReviewerPsikotes)
                      ? `Klik untuk menonaktifkan wewenang reviewer dari ${psikolog.nama}`
                      : `Klik untuk mengaktifkan wewenang reviewer bagi ${psikolog.nama}`
                  }
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                      Boolean(psikolog.isReviewerPsikotes) ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
                <span
                  className={`text-xs font-bold ${
                    Boolean(psikolog.isReviewerPsikotes) ? "text-[#561269]" : "text-gray-400"
                  }`}
                >
                  {Boolean(psikolog.isReviewerPsikotes) ? "ON" : "OFF"}
                </span>
              </div>
            </div>
          </div>
          */}

          {/* 3. Grid Informasi Kontak & Kredensial Akun */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-gray-200/80 shadow-2xs space-y-2">
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Informasi Kontak
              </p>
              <div className="space-y-2 text-xs text-gray-700">
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#561269] shrink-0" />
                  <span className="font-medium text-gray-900">{psikolog.email}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-medium text-gray-900">{formatIndoPhoneWithPrefix(psikolog.noTelepon)}</span>
                </div>
                {psikolog.instagram && (
                  <div className="flex items-center gap-2.5">
                    <AtSign className="w-4 h-4 text-pink-600 shrink-0" />
                    <span className="font-medium text-gray-900">{psikolog.instagram}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-gray-200/80 shadow-2xs space-y-2.5">
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Akun Login & Tautan Aktivasi
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Email Akun:</span>
                  <span className="font-semibold text-gray-800">{psikolog.email}</span>
                </div>

                <div className="pt-2 flex items-center justify-between gap-2 border-t border-gray-100 flex-wrap">
                  <span className="text-[11px] text-gray-500 font-medium">Tindakan Link Aktivasi:</span>
                  <GenerateActivationLinkButton
                    accountId={psikolog.accountId || (psikolog as any).account?.id || (psikolog as any).id_account}
                    accountAktif={Boolean(psikolog.accountAktif || (psikolog as any).account?.accountAktif || (psikolog as any).account?.password || psikolog.statusAkses === "AKTIF" && psikolog.password)}
                    tokenAktivasi={psikolog.tokenAktivasi}
                    tokenExpiredAt={psikolog.tokenExpiredAt}
                    compact={true}
                    onUpdated={(next) => {
                      if (onUpdated) onUpdated(next)
                    }}
                    onRefreshFromServer={async () => {
                      if (onRefreshFromServer) await onRefreshFromServer()
                    }}
                  />
                </div>

                {activationUrl ? (
                  <div className="space-y-1.5 pt-1.5 border-t border-gray-100">
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      <span className="text-gray-500 text-[11px]">Tautan Aktivasi Akun:</span>
                      {isTokenExpired ? (
                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          ⚠️ Kedaluwarsa{psikolog.tokenExpiredAt ? ` (${formatExpiryDate(psikolog.tokenExpiredAt)})` : ""}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          ✓ Aktif s/d {formatExpiryDate(psikolog.tokenExpiredAt) || "3 hari"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={activationUrl}
                        className="flex-1 rounded-xl border border-purple-200 bg-purple-50/40 px-2.5 py-1.5 text-[11px] font-mono text-purple-950 focus:outline-none select-all shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-purple-200 bg-white text-[#561269] hover:bg-purple-50 active:scale-95 transition shadow-2xs cursor-pointer"
                      >
                        {isCopied ? "✓ Tersalin!" : "Salin"}
                      </button>
                      <button
                        type="button"
                        onClick={handleKirimWA}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-[#25D366] hover:bg-[#20ba5a] text-white transition active:scale-95 shadow-2xs cursor-pointer"
                        title="Kirim tautan aktivasi via WhatsApp"
                      >
                        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
                        </svg>
                        Kirim WA
                      </button>
                    </div>
                    <p className="text-[10px] text-gray-400 pt-0.5">
                      Tenaga ahli mengatur kata sandi secara mandiri melalui tautan ini.
                    </p>
                  </div>
                ) : (
                  <div className="pt-1.5 border-t border-gray-100">
                    <p className="text-[11px] text-gray-400">
                      Tautan aktivasi belum dibuat. Klik &quot;Generate Link&quot; di atas untuk membuat tautan baru.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4. Legalitas & Pendidikan */}
          <div className="p-5 rounded-3xl bg-white border border-gray-200/80 shadow-xs space-y-3">
            <p className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Legalitas & Riwayat Pendidikan
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-gray-500 text-[11px] mb-1">Surat Tanda Registrasi (STR):</p>
                <p className="font-mono font-semibold text-gray-900 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200/70">
                  {isPsikolog ? psikolog.noStr || "Belum diisi" : "Tidak memerlukan STR"}
                </p>
              </div>
              <div>
                <p className="text-gray-500 text-[11px] mb-1">Surat Izin Praktik Psikologi (SIPP):</p>
                <p className="font-mono font-semibold text-gray-900 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200/70">
                  {isPsikolog ? psikolog.noSipp || "Belum diisi" : "Tidak memerlukan SIPP"}
                </p>
              </div>
            </div>

            {psikolog.pendidikanText && (
              <div className="pt-2 border-t border-gray-100 flex items-start gap-2 text-xs">
                <BookOpen className="w-4 h-4 text-[#561269] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-gray-800">Riwayat Pendidikan: </span>
                  <span className="text-gray-600">{psikolog.pendidikanText}</span>
                </div>
              </div>
            )}
          </div>

          {/* 5. Bio & Quote */}
          {(psikolog.bio || psikolog.quote) && (
            <div className="p-5 rounded-3xl bg-white border border-gray-200/80 shadow-xs space-y-3">
              {psikolog.quote && (
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100 text-xs italic text-gray-700">
                  <Quote className="w-4 h-4 text-[#561269] shrink-0 mt-0.5" />
                  <p>&ldquo;{psikolog.quote}&rdquo;</p>
                </div>
              )}

              {psikolog.bio && (
                <div>
                  <p className="text-xs font-bold text-gray-900 mb-1">Perkenalan Psikolog:</p>
                  <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-line">{psikolog.bio}</p>
                </div>
              )}
            </div>
          )}

          {/* 6. Daftar Keahlian */}
          {psikolog.keahlian && psikolog.keahlian.length > 0 && (
            <div className="p-5 rounded-3xl bg-white border border-gray-200/80 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#561269]" />
                <p className="text-xs font-bold text-gray-900">
                  Bidang Keahlian & Topik Konseling
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {psikolog.keahlian.map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center rounded-xl bg-purple-50 border border-purple-200/80 px-3 py-1 text-xs font-medium text-[#561269]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 7. Rekening Bank (Payout Transfer) */}
          <div className="p-5 rounded-3xl bg-white border border-gray-200/80 shadow-xs space-y-2.5">
            <p className="text-xs font-bold text-gray-900">
              Rekening Bank (Payout Transfer)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-gray-400 block mb-0.5">Bank Penerima</span>
                <span className="font-semibold text-gray-800">
                  {(psikolog as any).bank_code || (psikolog as any).bankCode || "-"}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block mb-0.5">Nomor Rekening</span>
                <span className="font-mono font-semibold text-gray-800">
                  {(psikolog as any).nomor_rekening || (psikolog as any).nomorRekening || "-"}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block mb-0.5">Nama Pemilik Rekening</span>
                <span className="font-semibold text-gray-800">
                  {(psikolog as any).nama_pemilik_rek || (psikolog as any).namaPemilikRek || "-"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Modal */}
        <div className="flex items-center justify-end px-6 sm:px-8 py-4 border-t border-gray-100 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-gray-300 bg-white px-6 py-2.5 text-xs sm:text-sm font-bold text-gray-700 hover:bg-gray-100 transition active:scale-95 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}
