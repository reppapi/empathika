"use client"

import { BiroKomunitas } from "../../../types"
import { getBiroActivationUrl } from "../../../utils/biroHelpers"

interface BiroSuccessModalProps {
  isOpen: boolean
  isEditMode: boolean
  submittedBiro: BiroKomunitas | null
  nama: string
  emailAdmin: string
  telepon: string
  currentActivationUrl: string
  isCopied: boolean
  onCopyUrl: (url: string) => void
  onSendWhatsApp: (targetBiro?: BiroKomunitas | null) => void
  onCloseAndRedirect: () => void
}

export default function BiroSuccessModal({
  isOpen,
  isEditMode,
  submittedBiro,
  nama,
  emailAdmin,
  telepon,
  currentActivationUrl,
  isCopied,
  onCopyUrl,
  onSendWhatsApp,
  onCloseAndRedirect,
}: BiroSuccessModalProps) {
  if (!isOpen) return null

  const activationUrl = submittedBiro?.aktivasiToken
    ? getBiroActivationUrl(submittedBiro.aktivasiToken)
    : currentActivationUrl

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-gray-100 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h4 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
                {isEditMode ? "Perubahan Berhasil Disimpan!" : "Biro Berhasil Didaftarkan!"}
              </h4>
              <p className="text-xs text-gray-500 mt-0.5">
                Tautan aktivasi akun admin biro siap dikirimkan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseAndRedirect}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center transition cursor-pointer"
            aria-label="Tutup modal"
          >
            ✕
          </button>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-purple-50/50 p-4 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-gray-500">Nama Biro:</span>
            <span className="font-bold text-gray-900">{submittedBiro?.nama || nama || "Biro Baru"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Email Admin:</span>
            <span className="font-semibold text-gray-900">{submittedBiro?.emailAdmin || emailAdmin || "-"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">No. WhatsApp Tujuan:</span>
            <span className="font-mono font-bold text-gray-900">{submittedBiro?.telepon || telepon || "-"}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700">
            Tautan Aktivasi (Berlaku 3 Hari):
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              readOnly
              value={activationUrl}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-mono text-purple-950 focus:outline-none select-all"
            />
            <button
              type="button"
              onClick={() => onCopyUrl(activationUrl)}
              className="shrink-0 px-3 py-2 rounded-xl text-xs font-bold border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 shadow-2xs transition active:scale-95 cursor-pointer"
            >
              {isCopied ? "✓ Tersalin!" : "Salin"}
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <button
            type="button"
            onClick={() => onSendWhatsApp(submittedBiro)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold bg-[#25D366] hover:bg-[#20ba5a] text-white shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
            </svg>
            Kirim Tautan ke WhatsApp
          </button>
          <button
            type="button"
            onClick={onCloseAndRedirect}
            className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-2xl text-xs font-bold text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer"
          >
            Selesai & Lihat Daftar Biro
          </button>
        </div>
      </div>
    </div>
  )
}
