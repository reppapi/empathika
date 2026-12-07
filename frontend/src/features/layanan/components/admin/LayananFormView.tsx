"use client"

import { CloudUpload, CheckCircle2, ArrowLeft, Plus, Trash2 } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { CATEGORIES } from "../../data/layananData"
import { useAdminLayananForm } from "../../hooks/useAdminLayananForm"
import PriceInputField from "./form/PriceInputField"
import LayananBannerUpload from "./form/LayananBannerUpload"

interface LayananFormViewProps {
  layananId?: string
}

export default function LayananFormView({ layananId }: LayananFormViewProps) {
  const {
    isEditMode,
    item,
    loading,
    selectedCategory,
    setSelectedCategory,
    namaLayanan,
    setNamaLayanan,
    isOnline,
    setIsOnline,
    isOffline,
    setIsOffline,
    status,
    setStatus,
    deskripsi,
    setDeskripsi,
    hargaWeekday,
    setHargaWeekday,
    hargaWeekend,
    setHargaWeekend,
    hargaAsesmenOnline,
    setHargaAsesmenOnline,
    selectedPaketPsikotesId,
    setSelectedPaketPsikotesId,
    paketPsikotesOptions,
    imagePreview,
    successMsg,
    fotoKegiatan,
    manfaatList,
    setManfaatList,
    slotFileInputRefs,
    tarifPsikologWeekday,
    setTarifPsikologWeekday,
    tarifPsikologWeekend,
    setTarifPsikologWeekend,
    tarifKonselorWeekday,
    setTarifKonselorWeekday,
    tarifKonselorWeekend,
    setTarifKonselorWeekend,
    tarifPeerWeekday,
    setTarifPeerWeekday,
    tarifPeerWeekend,
    setTarifPeerWeekend,
    fileInputRef,
    isPartnership,
    isKonsultasi,
    getBackRoute,
    handleBack,
    handleSlotFileChange,
    handleSlotRemove,
    handleImageClick,
    handleImageChange,
    handleRemoveImage,
    handleSubmit,
  } = useAdminLayananForm(layananId)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px] text-gray-400 font-poppins text-sm animate-pulse">
        Memuat data layanan...
      </div>
    )
  }

  if (isEditMode && !item && !namaLayanan) {
    return (
      <div className="w-full max-w-5xl mx-auto bg-white rounded-3xl border border-gray-200/90 p-8 sm:p-10 font-poppins text-center shadow-xs">
        <p className="text-gray-800 font-bold text-lg mb-2">Layanan tidak ditemukan</p>
        <p className="text-gray-500 text-sm mb-6">ID layanan tidak valid atau data sudah dihapus.</p>
        <Link
          href={getBackRoute()}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#561269] text-white rounded-full text-sm font-bold shadow-sm hover:bg-[#430d52] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Layanan
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-6 font-poppins pb-16">
      {/* ── Top Bar: Back Button & Judul Halaman ── */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition cursor-pointer"
          title="Kembali ke Daftar Layanan"
          aria-label="Kembali"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
            className="w-5 h-5"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
        </button>
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">
          {isEditMode ? "Edit Layanan" : "Tambah Layanan Baru"}
        </h2>
      </div>

      {/* ── Container Form ── */}
      <div className="w-full bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6 shadow-xs">
        {!isEditMode && (
          <div>
            <h1 className="text-xl font-bold text-gray-800">Form Input Layanan</h1>
            <p className="text-sm text-gray-500 mt-1">Isi data layanan di bawah ini dengan lengkap</p>
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-3 animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-sm">
                {isEditMode ? "Perubahan berhasil disimpan!" : "Layanan berhasil ditambahkan!"}
              </p>
              <p className="text-xs text-emerald-700">Mengalihkan kembali ke daftar layanan...</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* ── Baris 1: Kategori Layanan & Status Layanan ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Kategori Layanan <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => {
                  const val = e.target.value
                  setSelectedCategory(val)
                  if (typeof window !== "undefined") {
                    localStorage.setItem("empathika_admin_layanan_category", val)
                  }
                }}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] bg-white cursor-pointer"
              >
                {CATEGORIES.filter((cat) => ["01", "03", "04", "05"].includes(cat.id)).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status Layanan <span className="text-red-500">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "Aktif" | "Nonaktif")}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] bg-white cursor-pointer"
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          {/* ── Baris 2: Nama Layanan & Metode Pelaksanaan ── */}
          <div className={`grid grid-cols-1 ${!isPartnership ? "md:grid-cols-2" : ""} gap-6`}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nama Layanan <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={namaLayanan}
                onChange={(e) => setNamaLayanan(e.target.value)}
                placeholder="Masukkan nama layanan"
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269]"
              />
            </div>

            {!isPartnership && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Metode Pelaksanaan <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-6 mt-2">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isOnline}
                      onChange={(e) => setIsOnline(e.target.checked)}
                      className="w-4 h-4 rounded text-[#561269] border-gray-300 focus:ring-[#561269] focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-sm font-medium text-gray-700">Online (Sesi Daring)</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isOffline}
                      onChange={(e) => setIsOffline(e.target.checked)}
                      className="w-4 h-4 rounded text-[#561269] border-gray-300 focus:ring-[#561269] focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-sm font-medium text-gray-700">Offline (Tatap Muka)</span>
                  </label>
                </div>
                {isOnline && isOffline && (
                  <p className="text-xs text-purple-700 font-medium mt-2">
                    ✓ Layanan fleksibel: Tersedia daring (Online) dan tatap muka (Offline).
                  </p>
                )}
                {isOnline && !isOffline && (
                  <p className="text-xs text-emerald-700 font-medium mt-2">
                    ✓ Layanan hanya tersedia secara daring (Online).
                  </p>
                )}
                {!isOnline && isOffline && (
                  <p className="text-xs text-amber-700 font-medium mt-2">
                    ✓ Layanan hanya tersedia secara tatap muka (Offline).
                  </p>
                )}
                {!isOnline && !isOffline && (
                  <p className="text-xs text-red-500 font-medium mt-2">
                    ⚠️ Mohon pilih minimal satu metode pelaksanaan!
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ── Baris 3: Deskripsi Layanan ── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Deskripsi Layanan <span className="text-red-500">*</span>
              </label>
              {isKonsultasi && (
                <span
                  className={`text-xs font-semibold ${
                    deskripsi.length >= 120 ? "text-amber-600 font-bold" : "text-gray-400"
                  }`}
                >
                  {deskripsi.length} / 120 karakter
                </span>
              )}
            </div>
            <textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              maxLength={isKonsultasi ? 120 : undefined}
              placeholder={
                isKonsultasi
                  ? "Contoh: Konseling tatap muka langsung di rumah klien bersama psikolog profesional untuk kenyamanan konsultasi."
                  : "Masukkan deskripsi mengenai layanan ini"
              }
              rows={3}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] resize-y whitespace-pre-wrap"
            />
            {isKonsultasi && (
              <p className="text-[11px] text-gray-500 mt-1">
                Maksimal 120 karakter agar deskripsi tampil padat dan pas 2 baris pada kartu layanan.
              </p>
            )}
          </div>

          {/* Kolom Manfaat Khusus Workshop & Seminar */}
          {isPartnership && (
            <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#F8EFFF] to-white border border-purple-100 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="block text-sm font-bold text-[#561269]">
                    Manfaat {selectedCategory === "03" ? "Workshop" : "Seminar"}
                  </label>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Tambahkan poin-poin manfaat yang akan didapatkan peserta pada kartu manfaat di halaman klien.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManfaatList((prev) => [...prev, ""])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#561269] hover:bg-[#430d52] text-white rounded-lg text-xs font-semibold transition cursor-pointer self-start sm:self-auto shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Manfaat
                </button>
              </div>

              <div className="space-y-3 pt-1">
                {manfaatList.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs shrink-0 select-none">
                      ✓
                    </div>
                    <input
                      type="text"
                      value={m}
                      onChange={(e) => {
                        const val = e.target.value
                        setManfaatList((prev) => {
                          const next = [...prev]
                          next[idx] = val
                          return next
                        })
                      }}
                      placeholder={`Manfaat ${idx + 1}`}
                      className="flex-1 px-3.5 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] bg-white placeholder:text-gray-400 placeholder:font-normal"
                    />
                    {manfaatList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setManfaatList((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer shrink-0"
                        title="Hapus manfaat ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Baris 4: Percabangan Sesuai Kategori ── */}
          {selectedCategory === "01" ? (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-purple-50/50 border border-purple-200/80 space-y-4">
                <div>
                  <label className="block text-sm font-bold text-[#561269]">
                    Tarif Konsultasi per Tenaga Ahli <span className="text-red-500">*</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                  {[
                    {
                      label: "Psikolog",
                      dotColor: "bg-[#561269]",
                      activeBorder: "border-purple-300 ring-1 ring-purple-200",
                      divider: "border-purple-100",
                      badgeActive: "bg-purple-100 text-[#561269]",
                      wk: tarifPsikologWeekday,
                      setWk: setTarifPsikologWeekday,
                      wknd: tarifPsikologWeekend,
                      setWknd: setTarifPsikologWeekend,
                      phWk: "350.000",
                      phWknd: "450.000",
                    },
                    {
                      label: "Konselor",
                      dotColor: "bg-blue-600",
                      activeBorder: "border-blue-300 ring-1 ring-blue-200",
                      divider: "border-blue-100",
                      badgeActive: "bg-blue-100 text-blue-700",
                      wk: tarifKonselorWeekday,
                      setWk: setTarifKonselorWeekday,
                      wknd: tarifKonselorWeekend,
                      setWknd: setTarifKonselorWeekend,
                      phWk: "250.000",
                      phWknd: "350.000",
                    },
                    {
                      label: "Peer Konselor",
                      dotColor: "bg-emerald-600",
                      activeBorder: "border-emerald-300 ring-1 ring-emerald-200",
                      divider: "border-emerald-100",
                      badgeActive: "bg-emerald-100 text-emerald-700",
                      wk: tarifPeerWeekday,
                      setWk: setTarifPeerWeekday,
                      wknd: tarifPeerWeekend,
                      setWknd: setTarifPeerWeekend,
                      phWk: "150.000",
                      phWknd: "200.000",
                    },
                  ].map((expert) => {
                    const isActive = Boolean(expert.wk.trim() || expert.wknd.trim())
                    return (
                      <div
                        key={expert.label}
                        className={`p-4 rounded-xl border transition-all bg-white shadow-xs space-y-3 ${
                          isActive ? expert.activeBorder : "border-gray-200 opacity-85"
                        }`}
                      >
                        <div className={`flex items-center justify-between pb-2 border-b ${expert.divider}`}>
                          <div className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${expert.dotColor}`}></span>
                            <h4 className="text-xs font-bold text-gray-800">{expert.label}</h4>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isActive ? expert.badgeActive : "bg-gray-100 text-gray-400"
                            }`}
                          >
                            {isActive ? "Tersedia" : "Kosong"}
                          </span>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                            Weekday (Senin - Jumat)
                          </label>
                          <PriceInputField
                            value={expert.wk}
                            onChange={expert.setWk}
                            placeholder={expert.phWk}
                            required={false}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                            Weekend (Sabtu - Minggu)
                          </label>
                          <PriceInputField
                            value={expert.wknd}
                            onChange={expert.setWknd}
                            placeholder={expert.phWknd}
                            required={false}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <LayananBannerUpload
                imagePreview={imagePreview}
                fileInputRef={fileInputRef}
                onImageClick={handleImageClick}
                onImageChange={handleImageChange}
                onRemoveImage={handleRemoveImage}
              />
            </div>
          ) : selectedCategory === "05" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-800">
                    Tarif Layanan Asesmen <span className="text-red-500">*</span>
                  </label>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Pengisian tarif otomatis menyesuaikan metode pelaksanaan yang dipilih di atas.
                  </p>
                </div>

                {!isOnline && !isOffline && (
                  <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs">
                    ⚠️ Silakan centang minimal satu <strong>Metode Pelaksanaan</strong> (Online atau Offline) pada pilihan di atas.
                  </div>
                )}

                {isOnline && (
                  <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-3">
                    <div className="flex items-center gap-2 pb-2 border-b border-blue-100">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                      <h4 className="text-xs font-bold text-blue-900">Tarif Online (Pengerjaan Psikotes)</h4>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                        Tarif Asesmen Online <span className="text-red-500">*</span>
                      </label>
                      <PriceInputField
                        value={hargaAsesmenOnline}
                        onChange={setHargaAsesmenOnline}
                        placeholder="350.000"
                        required={false}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                        Instrumen / Paket Soal Online
                      </label>
                      <select
                        value={selectedPaketPsikotesId}
                        onChange={(e) => setSelectedPaketPsikotesId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-xs sm:text-sm font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      >
                        <option value="">-- Pilih Instrumen Soal (atau Cocokkan Judul) --</option>
                        {paketPsikotesOptions.map((paket) => (
                          <option key={paket.id} value={paket.id}>
                            {paket.judul}
                            {paket.status && String(paket.status).toUpperCase() !== "PUBLISHED"
                              ? ` (${paket.status})`
                              : ""}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-gray-500 mt-1">
                        Pilih paket soal berbayar yang digunakan saat peserta memilih metode Asesmen Online.
                      </p>
                    </div>
                  </div>
                )}

                {isOffline && (
                  <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/40 space-y-3">
                    <div className="flex items-center gap-2 pb-2 border-b border-purple-100">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#561269]"></span>
                      <h4 className="text-xs font-bold text-[#561269]">Tarif Offline (Tatap Muka di Klinik)</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                          Weekday (Senin - Jumat)
                        </label>
                        <PriceInputField
                          value={hargaWeekday}
                          onChange={setHargaWeekday}
                          placeholder="400.000"
                          required={false}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                          Weekend (Sabtu - Minggu)
                        </label>
                        <PriceInputField
                          value={hargaWeekend}
                          onChange={setHargaWeekend}
                          placeholder="500.000"
                          required={false}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <LayananBannerUpload
                imagePreview={imagePreview}
                fileInputRef={fileInputRef}
                onImageClick={handleImageClick}
                onImageChange={handleImageChange}
                onRemoveImage={handleRemoveImage}
              />
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <div className="mb-3">
                  <label className="block text-sm font-bold text-gray-800">
                    Foto Kegiatan (Maksimal 3 Foto)
                  </label>
                  <p className="text-xs text-gray-500 mt-1">
                    Foto pertama (Slot 1) otomatis menjadi{" "}
                    <span className="font-semibold text-[#561269]">banner kartu layanan</span> dan{" "}
                    <span className="font-semibold text-[#561269]">foto hero paling atas</span> pada halaman detail{" "}
                    {selectedCategory === "03" ? "workshop" : "seminar"}.
                    <br />
                    <span className="font-semibold text-gray-700">Rekomendasi ukuran: </span>
                    <span className="font-bold text-[#561269]">
                      1200 × 675 piksel (Landscape / Memanjang, Rasio 16:9)
                    </span>{" "}
                    agar foto pas dan tajam di halaman klien.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[0, 1, 2].map((slotIdx) => {
                    const isSlot0 = slotIdx === 0
                    const currentPhoto = fotoKegiatan[slotIdx]

                    return (
                      <div
                        key={slotIdx}
                        className={`relative rounded-2xl border-2 transition-all p-3.5 flex flex-col justify-between ${
                          isSlot0
                            ? "border-[#561269]/40 bg-purple-50/20 shadow-xs ring-1 ring-[#561269]/10"
                            : "border-gray-200 bg-gray-50/40 hover:border-gray-300"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2.5">
                          <span
                            className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                              isSlot0 ? "bg-[#561269] text-white shadow-xs" : "bg-gray-200 text-gray-700"
                            }`}
                          >
                            {isSlot0 ? "⭐ Foto 1 (Sampul & Hero)" : `Foto Kegiatan ${slotIdx + 1}`}
                          </span>
                          {isSlot0 && <span className="text-[10px] text-[#561269] font-bold">Utama</span>}
                        </div>

                        {currentPhoto ? (
                          <div className="relative w-full h-40 rounded-xl overflow-hidden bg-gray-100 border border-gray-200 flex items-center justify-center group">
                            <Image
                              src={currentPhoto}
                              alt={`Foto Kegiatan ${slotIdx + 1}`}
                              fill
                              className="object-cover transition-transform duration-300 group-hover:scale-105"
                              unoptimized
                            />
                            <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white text-[10px] font-medium pointer-events-none">
                              1200 × 675 px
                            </div>
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => slotFileInputRefs[slotIdx].current?.click()}
                                className="px-3 py-1.5 rounded-full bg-white text-gray-800 text-[11px] font-bold shadow hover:bg-gray-100 transition cursor-pointer"
                              >
                                Ganti Foto
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleSlotRemove(slotIdx, e)}
                                className="px-3 py-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold shadow hover:bg-red-700 transition cursor-pointer"
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => slotFileInputRefs[slotIdx].current?.click()}
                            className="h-40 rounded-xl border-2 border-dashed border-gray-300 hover:border-[#561269] hover:bg-purple-50/40 flex flex-col items-center justify-center p-3 text-center cursor-pointer transition-all group"
                          >
                            <input
                              type="file"
                              ref={slotFileInputRefs[slotIdx]}
                              onChange={(e) => handleSlotFileChange(slotIdx, e)}
                              accept="image/jpeg, image/png, image/webp"
                              className="hidden"
                            />
                            <div className="p-2.5 rounded-full bg-white group-hover:bg-purple-100 text-gray-400 group-hover:text-[#561269] shadow-xs mb-2 transition-colors">
                              <CloudUpload className="w-5 h-5" />
                            </div>
                            <p className="text-xs font-bold text-gray-700 group-hover:text-[#561269] transition-colors">
                              {isSlot0 ? "Unggah Foto Sampul" : `Unggah Foto Kegiatan ${slotIdx + 1}`}
                            </p>
                            <p className="text-[11px] font-semibold text-[#561269] mt-0.5">
                              1200 × 675 px (16:9)
                            </p>
                            <p className="text-[10px] text-gray-400 mt-0.5">Format JPG, PNG, atau WebP</p>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── Tombol Aksi Form ── */}
          <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-100">
            <button
              type="button"
              onClick={handleBack}
              className="px-6 py-2.5 border border-gray-300 rounded-full text-sm font-medium text-gray-700 hover:bg-gray-50 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 rounded-full text-sm font-bold shadow-sm transition active:scale-95 cursor-pointer"
            >
              {isEditMode ? "Simpan Perubahan" : "Simpan Layanan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
