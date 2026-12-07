"use client"

import GenerateActivationLinkButton from "@/features/psikolog/components/admin/GenerateActivationLinkButton"
import { biroAdminService } from "@/services/biro.service"
import { formatExpiryDisplay, toIsoExpiry } from "@/lib/activation"
import { StatusAktivasiBiro } from "../../../types"

interface BiroActivationLinkSectionProps {
  isEditMode: boolean
  realAccountId: string
  accountAktif: boolean
  aktivasiToken: string
  tokenExpiredAt: string
  currentActivationUrl: string
  isCopied: boolean
  expiryIso: string | undefined
  linkActive: boolean
  remainingText: string
  setAktivasiToken: (val: string) => void
  setTokenExpiredAt: (val: string) => void
  setAccountAktif: (val: boolean) => void
  setStatusAktivasi: (val: StatusAktivasiBiro) => void
  setIsCopied: (val: boolean) => void
  onGenerateToken: () => void
  onRegenerateToken: () => void
  onCopyLink: () => void
}

export default function BiroActivationLinkSection({
  isEditMode,
  realAccountId,
  accountAktif,
  aktivasiToken,
  tokenExpiredAt,
  currentActivationUrl,
  isCopied,
  expiryIso,
  linkActive,
  remainingText,
  setAktivasiToken,
  setTokenExpiredAt,
  setAccountAktif,
  setStatusAktivasi,
  setIsCopied,
  onGenerateToken,
  onRegenerateToken,
  onCopyLink,
}: BiroActivationLinkSectionProps) {
  return (
    <div className="rounded-2xl border border-purple-200/80 bg-purple-50/50 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="text-xs font-bold text-[#561269] flex items-center gap-1.5 uppercase tracking-wider">
          <svg className="w-4 h-4 text-[#561269]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Tautan Aktivasi Akun Biro (3 Hari)
        </label>

        {isEditMode && realAccountId ? (
          <GenerateActivationLinkButton
            accountId={realAccountId}
            accountAktif={accountAktif}
            tokenAktivasi={aktivasiToken}
            tokenExpiredAt={tokenExpiredAt}
            compact={true}
            onUpdated={(next) => {
              if (next.tokenAktivasi !== undefined) setAktivasiToken(next.tokenAktivasi || "")
              if (next.tokenExpiredAt !== undefined) setTokenExpiredAt(toIsoExpiry(next.tokenExpiredAt) || "")
              if (next.accountAktif !== undefined) {
                setAccountAktif(next.accountAktif)
                if (next.accountAktif) setStatusAktivasi("Aktif")
              }
              setIsCopied(false)
            }}
            onRefreshFromServer={async () => {
              if (realAccountId) {
                try {
                  const res = await biroAdminService.getById(realAccountId)
                  if (res?.data) {
                    if (res.data.tokenAktivasi) setAktivasiToken(res.data.tokenAktivasi)
                    if (res.data.tokenExpiredAt) setTokenExpiredAt(toIsoExpiry(res.data.tokenExpiredAt) || "")
                    if (res.data.accountAktif !== undefined) setAccountAktif(res.data.accountAktif)
                  }
                } catch {}
              }
            }}
          />
        ) : !isEditMode ? (
          aktivasiToken ? (
            <button
              type="button"
              onClick={onRegenerateToken}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#561269] hover:text-purple-950 bg-white border border-purple-200 hover:bg-purple-100/60 px-2.5 py-1 rounded-xl transition active:scale-95 cursor-pointer shadow-2xs"
              title="Buat ulang token aktivasi baru"
            >
              <svg className="w-3.5 h-3.5 text-[#561269]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Generate Ulang Link
            </button>
          ) : (
            <button
              type="button"
              onClick={onGenerateToken}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#561269] hover:text-purple-950 bg-white border border-purple-200 hover:bg-purple-100/60 px-2.5 py-1 rounded-xl transition active:scale-95 cursor-pointer shadow-2xs"
              title="Buat tautan aktivasi sekarang"
            >
              <svg className="w-3.5 h-3.5 text-[#561269]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Generate Tautan
            </button>
          )
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          readOnly
          value={currentActivationUrl}
          placeholder={
            isEditMode
              ? "Belum ada link aktivasi (klik 'Generate Link' di samping)"
              : "Belum di-generate (klik 'Generate Tautan' atau otomatis dibuat saat submit)"
          }
          className="flex-1 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs font-mono text-purple-950 placeholder:text-gray-400 placeholder:font-sans focus:outline-none select-all shadow-2xs"
        />
        <button
          type="button"
          onClick={onCopyLink}
          disabled={!aktivasiToken}
          className="shrink-0 px-3 py-2 rounded-xl text-xs font-bold border border-purple-200 bg-white text-[#561269] hover:bg-purple-100/60 active:scale-95 transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isCopied ? "✓ Tersalin!" : "Salin"}
        </button>
      </div>

      {aktivasiToken && (
        <div className="rounded-xl bg-purple-100/70 border border-purple-200/90 px-3 py-2 text-[11px] space-y-1">
          <div className="flex items-center justify-between flex-wrap gap-1">
            <span className="text-gray-600 font-medium">Batas Masa Berlaku Link:</span>
            <span className="font-bold text-[#561269]">
              {formatExpiryDisplay(expiryIso)}
            </span>
          </div>
          <div className="flex items-center justify-between flex-wrap gap-1">
            <span className="text-gray-600 font-medium">Status Link:</span>
            {linkActive ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Aktif (sisa {remainingText})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                Sudah Kedaluwarsa
              </span>
            )}
          </div>
        </div>
      )}

      <p className="text-[11px] text-gray-500">
        Admin biro mengatur kata sandi secara mandiri dan mengaktifkan tenant melalui tautan ini.
      </p>
    </div>
  )
}
