"use client"

import Image from "next/image"
import { StatusAktivasiBiro } from "../../types"
import ActivationWarningModal from "@/components/common/ActivationWarningModal"
import PhoneInputField from "@/components/shared/PhoneInputField"
import { useAdminBiroForm } from "../../hooks/useAdminBiroForm"
import BiroActivationLinkSection from "./form/BiroActivationLinkSection"
import BiroSuccessModal from "./form/BiroSuccessModal"

interface AdminBiroFormClientProps {
  biroId?: string
}

export default function AdminBiroFormClient({ biroId }: AdminBiroFormClientProps) {
  const {
    router,
    fileInputRef,
    isEditMode,
    loading,
    notFound,
    nama,
    slug,
    logo,
    setLogo,
    deskripsi,
    setDeskripsi,
    warnaIdentitas,
    setWarnaIdentitas,
    emailAdmin,
    setEmailAdmin,
    telepon,
    setTelepon,
    alamat,
    setAlamat,
    statusAktivasi,
    setStatusAktivasi,
    realAccountId,
    accountAktif,
    setAccountAktif,
    aktivasiToken,
    setAktivasiToken,
    tokenExpiredAt,
    setTokenExpiredAt,
    isCopied,
    setIsCopied,
    isSuccessModalOpen,
    setIsSuccessModalOpen,
    submittedBiro,
    errors,
    setErrors,
    isSubmitting,
    currentActivationUrl,
    warningOpen,
    setWarningOpen,
    warningMessage,
    warningExpiry,
    warningRemaining,
    expiryIso,
    linkActive,
    remainingText,
    handleGenerateToken,
    handleRegenerateToken,
    handleCopyLink,
    handleKirimWA,
    handleNamaChange,
    handleSlugChange,
    handleFileChange,
    handleSubmit,
  } = useAdminBiroForm(biroId)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px] text-gray-400 font-poppins text-sm">
        Memuat data biro...
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[350px] text-center font-poppins gap-4">
        <div className="w-16 h-16 rounded-full bg-red-50 text-red-500 flex items-center justify-center">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-gray-800">Data Biro Tidak Ditemukan</h3>
        <p className="text-sm text-gray-500 max-w-md">
          Biro dengan ID tersebut tidak ditemukan atau mungkin sudah dihapus dari sistem.
        </p>
        <button
          type="button"
          onClick={() => router.push("/admin/tenant")}
          className="rounded-full bg-[#EAB308] hover:bg-[#CA8A04] px-6 py-2.5 text-sm font-bold text-gray-950 transition active:scale-95 cursor-pointer"
        >
          Kembali ke Pengaturan Tenant
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 font-poppins pb-16 w-full max-w-5xl mx-auto">
      {/* ── Heading Form & Tombol Kembali (Pola Event) ── */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-[#561269] transition-colors cursor-pointer"
          aria-label="Kembali"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2.5}
            stroke="currentColor"
            className="h-5 w-5"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
        </button>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">
            {isEditMode ? "Edit Konfigurasi Biro & Komunitas" : "Tambah Biro / Komunitas Baru"}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            {isEditMode
              ? "Perbarui informasi profil, alamat, kontak, dan identitas tenant"
              : "Daftarkan tenant biro baru ke ekosistem multi-tenant Empathika"}
          </p>
        </div>
      </div>

      {/* ── Container Form Utama ── */}
      <div className="w-full rounded-3xl border border-gray-200/90 bg-white p-6 sm:p-8 md:p-10 shadow-[0_2px_15px_rgba(0,0,0,0.03)]">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* Alert Error Submit */}
          {errors.submit && (
            <div id="submit-error-banner" className="rounded-2xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-red-700 shadow-xs animate-fadeIn">
              <svg className="w-5 h-5 shrink-0 text-red-500 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <p className="text-sm font-bold text-red-800">Gagal Menyimpan</p>
                <p className="text-xs text-red-600 mt-0.5">{errors.submit}</p>
              </div>
            </div>
          )}

          {/* Logo Biro Upload / Preview */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">
              Logo Biro atau Komunitas
            </label>
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div
                className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 bg-slate-50 flex items-center justify-center shrink-0 shadow-xs"
                style={{ borderColor: warnaIdentitas }}
              >
                {logo ? (
                  <Image src={logo} alt="Preview Logo" fill className="object-cover" />
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center text-xs font-extrabold"
                    style={{ color: warnaIdentitas, backgroundColor: `${warnaIdentitas}12` }}
                  >
                    <span>LOGO</span>
                  </div>
                )}
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition shadow-xs active:scale-95 cursor-pointer"
                    style={{ backgroundColor: warnaIdentitas || "#561269" }}
                  >
                    Pilih File Gambar
                  </button>
                  {logo && (
                    <button
                      type="button"
                      onClick={() => setLogo("")}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition active:scale-95 cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-600 font-medium">
                  Rekomendasi ukuran: <span className="font-bold text-[#561269]">500 × 500 piksel (Persegi / Rasio 1:1, logo di tengah)</span>
                </p>
                <p className="text-[11px] text-gray-400">
                  Format JPG, PNG, WEBP, atau SVG • Otomatis disesuaikan untuk navbar dan profil biro
                </p>
                {errors.logo && (
                  <p className="text-xs text-red-500 font-semibold">{errors.logo}</p>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/webp, image/svg+xml"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Grid: Nama Biro & Slug/URL Subdomain */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
            {/* Nama Biro */}
            <div data-has-error={Boolean(errors.nama)}>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Nama Biro atau Komunitas <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={nama}
                onChange={(e) => handleNamaChange(e.target.value)}
                placeholder="Contoh: Biro Konseling Cendekia"
                className={`w-full rounded-xl border px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none transition shadow-xs ${
                  errors.nama
                    ? "border-red-400 bg-red-50/30 focus:border-red-500"
                    : "border-gray-200 bg-white focus:border-[#561269] focus:ring-1 focus:ring-[#561269]"
                }`}
              />
              {errors.nama && <p className="text-xs text-red-500 mt-1 font-medium">{errors.nama}</p>}
            </div>

            {/* Slug / Subdomain URL */}
            <div data-has-error={Boolean(errors.slug)}>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Slug / Subdomain URL <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="cendekia-muda"
                className={`w-full rounded-xl border px-4 py-3 text-sm text-gray-900 placeholder-gray-400 font-mono focus:outline-none transition shadow-xs ${
                  errors.slug
                    ? "border-red-400 bg-red-50/30 focus:border-red-500"
                    : "border-gray-200 bg-white focus:border-[#561269] focus:ring-1 focus:ring-[#561269]"
                }`}
              />
              <p className="text-[11px] text-gray-500 font-mono mt-1">
                Akses Website (Subdomain): {slug ? `${slug}.localhost:3000` : "slug-biro.localhost:3000"}
              </p>
              {errors.slug && <p className="text-xs text-red-500 mt-0.5 font-medium">{errors.slug}</p>}
            </div>
          </div>

          {/* Grid: Email Admin & No Telepon */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
            {/* Email Admin */}
            <div data-has-error={Boolean(errors.emailAdmin)}>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Email Admin Biro <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={emailAdmin}
                onChange={(e) => {
                  setEmailAdmin(e.target.value)
                  if (errors.emailAdmin) setErrors((prev) => ({ ...prev, emailAdmin: "" }))
                }}
                placeholder="admin@cendekiamuda.org"
                className={`w-full rounded-xl border px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none transition shadow-xs ${
                  errors.emailAdmin
                    ? "border-red-400 bg-red-50/30 focus:border-red-500"
                    : "border-gray-200 bg-white focus:border-[#561269] focus:ring-1 focus:ring-[#561269]"
                }`}
              />
              {errors.emailAdmin && (
                <p className="text-xs text-red-500 mt-1 font-medium">{errors.emailAdmin}</p>
              )}
            </div>

            {/* No Telepon */}
            <div data-has-error={Boolean(errors.telepon)}>
              <PhoneInputField
                label="No WhatsApp"
                labelClassName="uppercase tracking-wider font-bold mb-2 text-xs"
                required
                value={telepon}
                onChange={(val) => {
                  setTelepon(val)
                  if (errors.telepon) setErrors((prev) => ({ ...prev, telepon: "" }))
                }}
                error={errors.telepon}
                placeholder="+62 821-7373-9213"
                inputClassName="px-4 py-3 text-sm rounded-xl border-gray-200 bg-white focus:border-[#561269] focus:ring-1 focus:ring-[#561269] shadow-xs"
              />
            </div>
          </div>

          {/* Tautan Aktivasi Akun Biro (3 Hari) */}
          <BiroActivationLinkSection
            isEditMode={isEditMode}
            realAccountId={realAccountId}
            accountAktif={accountAktif}
            aktivasiToken={aktivasiToken}
            tokenExpiredAt={tokenExpiredAt}
            currentActivationUrl={currentActivationUrl}
            isCopied={isCopied}
            expiryIso={expiryIso || undefined}
            linkActive={linkActive}
            remainingText={remainingText}
            setAktivasiToken={setAktivasiToken}
            setTokenExpiredAt={setTokenExpiredAt}
            setAccountAktif={setAccountAktif}
            setStatusAktivasi={setStatusAktivasi}
            setIsCopied={setIsCopied}
            onGenerateToken={handleGenerateToken}
            onRegenerateToken={handleRegenerateToken}
            onCopyLink={handleCopyLink}
          />

          {/* Kode Warna Identitas */}
          <div data-has-error={Boolean(errors.warnaIdentitas)}>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Kode Warna Identitas <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-3 p-3 rounded-2xl border border-gray-200/80 bg-white shadow-xs">
              <input
                type="color"
                value={warnaIdentitas}
                onChange={(e) => {
                  setWarnaIdentitas(e.target.value.toUpperCase())
                  if (errors.warnaIdentitas) setErrors((prev) => ({ ...prev, warnaIdentitas: "" }))
                }}
                className="w-10 h-10 rounded-xl border border-gray-300 cursor-pointer p-0.5 bg-white shrink-0"
                title="Pilih warna"
              />
              <div className="flex-1">
                <input
                  type="text"
                  value={warnaIdentitas}
                  onChange={(e) => {
                    setWarnaIdentitas(e.target.value.toUpperCase())
                    if (errors.warnaIdentitas) setErrors((prev) => ({ ...prev, warnaIdentitas: "" }))
                  }}
                  placeholder="#561269"
                  maxLength={7}
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2 text-xs sm:text-sm font-mono font-bold text-gray-800 uppercase focus:outline-none focus:border-[#561269]"
                />
              </div>
              <span
                className="w-8 h-8 rounded-lg border border-gray-200 shadow-xs shrink-0"
                style={{ backgroundColor: warnaIdentitas }}
                title={`Pratinjau: ${warnaIdentitas}`}
              />
            </div>
            {errors.warnaIdentitas && (
              <p className="text-xs text-red-500 mt-1 font-medium">{errors.warnaIdentitas}</p>
            )}
          </div>

          {/* Alamat Kantor / Komunitas */}
          <div data-has-error={Boolean(errors.alamat)}>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Alamat Kantor / Komunitas <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={alamat}
              onChange={(e) => {
                setAlamat(e.target.value)
                if (errors.alamat) setErrors((prev) => ({ ...prev, alamat: "" }))
              }}
              placeholder="Contoh: Jl. Kaliurang KM 5, Sleman, D.I. Yogyakarta"
              className={`w-full rounded-xl border px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none transition shadow-xs ${
                errors.alamat
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-gray-200 bg-white focus:border-[#561269] focus:ring-1 focus:ring-[#561269]"
              }`}
            />
            {errors.alamat && <p className="text-xs text-red-500 mt-1 font-medium">{errors.alamat}</p>}
          </div>

          {/* Deskripsi Profil */}
          <div data-has-error={Boolean(errors.deskripsi)}>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Deskripsi Profil Biro <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              value={deskripsi}
              onChange={(e) => {
                setDeskripsi(e.target.value)
                if (errors.deskripsi) setErrors((prev) => ({ ...prev, deskripsi: "" }))
              }}
              placeholder="Tuliskan gambaran layanan, komunitas sasaran, atau visi biro..."
              className={`w-full rounded-xl border px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none transition shadow-xs leading-relaxed ${
                errors.deskripsi
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-gray-200 bg-white focus:border-[#561269] focus:ring-1 focus:ring-[#561269]"
              }`}
            />
            {errors.deskripsi && (
              <p className="text-xs text-red-500 mt-1 font-medium">{errors.deskripsi}</p>
            )}
          </div>

          {/* Status Aktivasi (Saat Edit) */}
          {isEditMode && (
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Status Aktivasi Tenant
              </label>
              <select
                value={statusAktivasi}
                onChange={(e) => setStatusAktivasi(e.target.value as StatusAktivasiBiro)}
                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 focus:border-[#561269] focus:outline-none focus:ring-1 focus:ring-[#561269] transition shadow-xs"
              >
                <option value="Menunggu Aktivasi">Menunggu Aktivasi</option>
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          )}

          {/* Footer Tombol Aksi */}
          <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-100">
            <button
              type="button"
              onClick={() => router.back()}
              disabled={isSubmitting}
              className="rounded-full border border-gray-300 bg-white px-6 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-100 transition-all cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] px-8 py-2.5 text-sm font-bold text-gray-950 shadow-sm hover:shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <span>Menyimpan...</span>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>{isEditMode ? "Simpan Perubahan" : "Tambah Biro"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* MODAL POPUP SETELAH SUBMIT: TAMPILKAN LINK AKTIVASI & TOMBOL WHATSAPP */}
      <BiroSuccessModal
        isOpen={isSuccessModalOpen}
        isEditMode={isEditMode}
        submittedBiro={submittedBiro}
        nama={nama}
        emailAdmin={emailAdmin}
        telepon={telepon}
        currentActivationUrl={currentActivationUrl}
        isCopied={isCopied}
        onCopyUrl={(url) => {
          if (!url) return
          navigator.clipboard.writeText(url)
          setIsCopied(true)
          setTimeout(() => setIsCopied(false), 2000)
        }}
        onSendWhatsApp={handleKirimWA}
        onCloseAndRedirect={() => {
          setIsSuccessModalOpen(false)
          router.push("/admin/tenant")
        }}
      />

      {/* Pop-up Peringatan Link Masih Berlaku (3 Hari) */}
      <ActivationWarningModal
        isOpen={warningOpen}
        onClose={() => setWarningOpen(false)}
        message={warningMessage}
        expiryDateText={warningExpiry}
        remainingText={warningRemaining}
      />
    </div>
  )
}
