/**
 * Komponen Halaman Detail Paket Psikotes Admin.
 * Disesuaikan persis dengan 4 bagian spesifik:
 * 1. Informasi Paket
 * 2. Informasi Alat Ukur
 * 3. Daftar Soal
 * 4. Skoring & Interpretasi
 */
"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Package,
  ListOrdered,
  Scale,
  ChevronLeft,
  ChevronRight,
  Save,
  Loader2,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  X,
  CloudUpload,
} from "lucide-react";
import { psikotesService, PaketPsikotesApiResponse } from "@/services/psikotes.service";
import { processAndUploadImage } from "@/lib/imageCompressor";

interface Props {
  paketId: string;
}

type TabType = "paket" | "soal" | "skoring_interpretasi";

export default function AdminDetailPaketClient({ paketId }: Props) {
  const router = useRouter();

  // Tab State
  const [activeTab, setActiveTab] = useState<TabType>("paket");

  // Data State
  const [paket, setPaket] = useState<PaketPsikotesApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Tab Soal Pagination
  const [currentPageSoal, setCurrentPageSoal] = useState(1);
  const itemsPerPageSoal = 10;

  // Notification Toast State
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Fetch detail paket psikotes
  const fetchPaketDetail = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await psikotesService.getById(paketId, { allowDraft: true });
      if (res && res.success && res.data) {
        setPaket(res.data);
      } else {
        setErrorMessage("Data paket psikotes tidak ditemukan di database.");
      }
    } catch (err: any) {
      console.error("Gagal memuat detail paket:", err);
      setErrorMessage(
        err?.response?.data?.message || "Gagal mengambil data paket psikotes dari server."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (paketId) {
      fetchPaketDetail();
    }
  }, [paketId]);

  // Status Toggle & Security Confirmation Modal State
  const [isConfirmDraftOpen, setIsConfirmDraftOpen] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Edit Informasi Paket State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [isSavingInfo, setIsSavingInfo] = useState(false);
  const [editForm, setEditForm] = useState<{
    judul: string;
    tentang_tes: string;
    psikoedukasi: string;
    target_usia: string;
    harga: string;
    status: "PUBLISHED" | "DRAFT";
    banner_url: string;
  }>({
    judul: "",
    tentang_tes: "",
    psikoedukasi: "",
    target_usia: "",
    harga: "0",
    status: "PUBLISHED",
    banner_url: "",
  });

  const handleStartEditInfo = () => {
    if (!paket) return;
    setEditForm({
      judul: paket.judul || "",
      tentang_tes: paket.tentang_tes || "",
      psikoedukasi: paket.psikoedukasi || "",
      target_usia: paket.target_usia || "",
      harga: String(Number(paket.harga) || 0),
      status: paket.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
      banner_url: paket.banner_url || "",
    });
    setIsEditingInfo(true);
  };

  const handleCancelEditInfo = () => {
    setIsEditingInfo(false);
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await processAndUploadImage(file, {
        maxWidth: 1200,
        maxHeight: 675,
        quality: 0.85,
      });
      setEditForm((prev) => ({ ...prev, banner_url: result.url }));
    } catch (err: any) {
      showToast(err?.message || "Gagal mengunggah gambar banner.", "error");
    }
  };

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paket || isSavingInfo) return;

    const cleanJudul = editForm.judul.trim();
    if (!cleanJudul) {
      showToast("Nama paket psikotes wajib diisi.", "error");
      return;
    }

    const isPaketGratis = paket.jenis_akses === "GRATIS";
    const parsedHarga = isPaketGratis ? 0 : Number(editForm.harga || 0);
    if (!isPaketGratis && (!Number.isFinite(parsedHarga) || parsedHarga <= 0)) {
      showToast("Harga paket berbayar harus lebih dari Rp 0.", "error");
      return;
    }

    setIsSavingInfo(true);
    try {
      const payload = {
        judul: cleanJudul,
        tentang_tes: editForm.tentang_tes.trim() || null,
        psikoedukasi: editForm.psikoedukasi.trim() || null,
        target_usia: editForm.target_usia.trim() || null,
        harga: parsedHarga,
        status: editForm.status,
        banner_url: editForm.banner_url.trim() || null,
      };
      const res = await psikotesService.update(paket.id, payload);
      if (res && res.success) {
        setPaket((prev) =>
          prev
            ? {
                ...prev,
                ...payload,
              }
            : null
        );
        setIsEditingInfo(false);
        showToast("Informasi paket psikotes berhasil diperbarui.");
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal menyimpan perubahan paket", "error");
    } finally {
      setIsSavingInfo(false);
    }
  };

  // Handle Initiation of Status Toggle
  const handleInitiateToggleStatus = () => {
    if (!paket) return;
    if (paket.status === "PUBLISHED") {
      // Buka modal konfirmasi keamanan sebelum beralih ke Draf
      setIsConfirmDraftOpen(true);
    } else {
      executeToggleStatus("PUBLISHED");
    }
  };

  // Eksekusi perubahan status paket
  const executeToggleStatus = async (targetStatus: "PUBLISHED" | "DRAFT") => {
    if (!paket) return;
    setIsUpdatingStatus(true);
    try {
      const res = await psikotesService.update(paket.id, { status: targetStatus });
      if (res && res.success) {
        showToast(
          `Status paket berhasil diubah menjadi ${
            targetStatus === "PUBLISHED" ? "Aktif" : "Nonaktif"
          }`
        );
        setPaket((prev) => (prev ? { ...prev, status: targetStatus } : null));
        setIsConfirmDraftOpen(false);
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal memperbarui status paket", "error");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Metadata Alat Ukur & Dimensi Helpers
  const alatUkur = paket?.alat_ukur;
  const dimensiList = alatUkur?.dimensiList || [];
  const soalList = paket?.soal_psikotes || [];
  const interpretasiList = paket?.interpretasi_psikotes || [];
  const [isEditingInterpretasi, setIsEditingInterpretasi] = useState(false);
  const [draftInterpretasi, setDraftInterpretasi] = useState(interpretasiList);

  useEffect(() => {
    setDraftInterpretasi(paket?.interpretasi_psikotes || []);
    setIsEditingInterpretasi(false);
  }, [paket?.id]);

  const activeInterpretasiList = draftInterpretasi;

  // Urutan butir soal
  const sortedSoalList = useMemo(() => {
    return [...soalList].sort((a, b) => a.urutan - b.urutan);
  }, [soalList]);

  // Pagination Soal
  const totalPagesSoal = Math.ceil(sortedSoalList.length / itemsPerPageSoal) || 1;
  const paginatedSoalList = useMemo(() => {
    const start = (currentPageSoal - 1) * itemsPerPageSoal;
    return sortedSoalList.slice(start, start + itemsPerPageSoal);
  }, [sortedSoalList, currentPageSoal, itemsPerPageSoal]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-500 font-poppins gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#561269]" />
        <p className="text-sm font-medium">Memuat rincian paket psikotes...</p>
      </div>
    );
  }

  if (errorMessage || !paket) {
    return (
      <div className="p-8 max-w-xl mx-auto rounded-3xl bg-amber-50/80 border border-amber-200 text-center space-y-4 font-poppins my-12">
        <AlertCircle className="w-10 h-10 text-amber-600 mx-auto" />
        <h3 className="text-lg font-bold text-amber-900">Paket Tidak Ditemukan</h3>
        <p className="text-sm text-amber-800">{errorMessage || "Data paket tidak tersedia."}</p>
        <button
          type="button"
          onClick={() => router.push("/admin/psikotes?tab=paket")}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#561269] text-white text-xs font-bold hover:bg-[#763E8B] transition shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Manajemen Paket</span>
        </button>
      </div>
    );
  }

  const isPublished = paket.status === "PUBLISHED";
  const isGratis = paket.jenis_akses === "GRATIS";
  const activeParticipants = paket.statistik?.tes_sedang_berlangsung ?? 0;

  return (
    <div className="flex flex-col gap-6 font-poppins pb-20 w-full animate-in fade-in duration-200">
      {/* ── Toast Notification ── */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-[120] animate-in slide-in-from-top-4 duration-300">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs sm:text-sm font-semibold ${
              toastMessage.type === "success"
                ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                : "bg-rose-50 text-rose-900 border-rose-200"
            }`}
          >
            {toastMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* ── Header Atas: Bersih & Minimalis ── */}
      <div className="flex items-center justify-between gap-4 pt-1">
        <Link
          href="/admin/psikotes?tab=paket"
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:text-[#561269] hover:bg-purple-50/40 transition shadow-xs shrink-0"
          title="Kembali ke Katalog Paket"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </Link>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleInitiateToggleStatus}
            disabled={isUpdatingStatus}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 ${
              isPublished
                ? "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
                : "bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950"
            } ${isUpdatingStatus ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            {isUpdatingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isPublished ? "Nonaktifkan Paket" : "Aktifkan Paket"}</span>
          </button>
        </div>
      </div>

      {/* ── Tab Navigation Bar (3 Tab) ── */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-gray-200/80 pb-px scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab("paket")}
          className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "paket"
              ? "border-[#561269] text-[#561269] bg-purple-50/30 rounded-t-xl"
              : "border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300"
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Informasi Paket</span>
        </button>

        {isGratis && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab("soal")}
              className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "soal"
                  ? "border-[#561269] text-[#561269] bg-purple-50/30 rounded-t-xl"
                  : "border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300"
              }`}
            >
              <ListOrdered className="w-4 h-4" />
              <span>Daftar Soal</span>
              <span className="text-[10px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full font-bold">
                {soalList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("skoring_interpretasi")}
              className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "skoring_interpretasi"
                  ? "border-[#561269] text-[#561269] bg-purple-50/30 rounded-t-xl"
                  : "border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300"
              }`}
            >
              <Scale className="w-4 h-4" />
              <span>Skoring &amp; Interpretasi</span>
            </button>
          </>
        )}
      </div>

      {/* ── TAB CONTENT ── */}
      <div className="space-y-6">
        {/* ==================================================================== */}
        {/* 1. INFORMASI PAKET */}
        {/* ==================================================================== */}
        {activeTab === "paket" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Card 1: Pengaturan Paket (Dapat Diedit Admin) */}
            <form
              onSubmit={handleSaveInfo}
              className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 sm:p-8 space-y-6"
            >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-gray-900">
                Informasi Paket Layanan
              </h3>

              {isEditingInfo ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelEditInfo}
                    disabled={isSavingInfo}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 transition shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingInfo}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-gray-950 bg-[#EAB308] hover:bg-[#CA8A04] transition shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {isSavingInfo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isSavingInfo ? "Menyimpan..." : "Simpan Perubahan"}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartEditInfo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-gray-950 bg-[#EAB308] hover:bg-[#CA8A04] transition shadow-xs cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Informasi</span>
                </button>
              )}
            </div>

            {/* Bagian 1: Pengaturan Paket (Form Fields, disabled saat belum Edit) */}
            <div className="space-y-5 text-xs sm:text-sm">
              {/* Baris 1: Banner (Kiri) + Nama Paket & Harga Paket (Kanan) */}
              <div className="flex flex-col lg:flex-row gap-5 items-start">
                {/* Banner Paket (16:9) */}
                <div className="w-full lg:w-72 shrink-0 space-y-2">
                  <label className="text-xs font-semibold text-gray-500 block">
                    Banner Paket (16:9)
                  </label>
                  <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center">
                    {(isEditingInfo ? editForm.banner_url : paket.banner_url) ? (
                      <img
                        src={(isEditingInfo ? editForm.banner_url : paket.banner_url) || ""}
                        alt={paket.judul}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-gray-400">Belum ada banner</span>
                    )}
                  </div>
                  {isEditingInfo && (
                    <div className="flex items-center gap-3 pt-0.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleBannerUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        <span>Unggah Banner</span>
                      </button>
                      {editForm.banner_url && (
                        <button
                          type="button"
                          onClick={() => setEditForm((prev) => ({ ...prev, banner_url: "" }))}
                          className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Nama Paket & Harga Paket */}
                <div className="flex-1 w-full grid grid-cols-1 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-gray-500 block mb-1.5">
                      Nama Paket Psikotes
                    </label>
                    <input
                      type="text"
                      disabled={!isEditingInfo}
                      value={isEditingInfo ? editForm.judul : paket.judul || ""}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, judul: e.target.value }))}
                      placeholder="Masukkan nama paket psikotes"
                      required
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition focus:outline-none ${
                        !isEditingInfo
                          ? "bg-gray-50/80 border-gray-200/80 text-gray-800 cursor-default"
                          : "bg-white border-gray-300 text-gray-900 focus:border-[#561269]"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-500 block mb-1.5">
                      Harga Paket
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400">
                        Rp
                      </span>
                      <input
                        type="text"
                        disabled={!isEditingInfo || isGratis}
                        value={
                          isEditingInfo
                            ? isGratis
                              ? "0"
                              : editForm.harga
                            : isGratis || !paket.harga || Number(paket.harga) === 0
                              ? "-"
                              : Number(paket.harga).toLocaleString("id-ID")
                        }
                        onChange={(e) => setEditForm((prev) => ({ ...prev, harga: e.target.value }))}
                        placeholder="Contoh: 150000"
                        className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition focus:outline-none ${
                          !isEditingInfo || isGratis
                            ? "bg-gray-50/80 border-gray-200/80 text-gray-800 cursor-default"
                            : "bg-white border-gray-300 text-gray-900 focus:border-[#561269]"
                        }`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Rentang Usia (Dapat diedit di Psikotes Berbayar) */}
              {!isGratis && (
                <div>
                  <label className="text-xs font-semibold text-gray-500 block mb-1.5">
                    Rentang Usia
                  </label>
                  <input
                    type="text"
                    disabled={!isEditingInfo}
                    value={isEditingInfo ? editForm.target_usia : paket.target_usia || alatUkur?.targetResponden || alatUkur?.targetUsia || ""}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, target_usia: e.target.value }))}
                    placeholder="Contoh: 13–19 tahun atau 18 tahun ke atas"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition focus:outline-none ${
                      !isEditingInfo
                        ? "bg-gray-50/80 border-gray-200/80 text-gray-800 cursor-default"
                        : "bg-white border-gray-300 text-gray-900 focus:border-[#561269]"
                    }`}
                  />
                </div>
              )}

              {/* Tentang Tes (Sekaligus Psikoedukasi untuk Psikotes Premium) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-gray-500 block">
                    {isGratis ? "Tentang Tes" : "Tentang Tes / Psikoedukasi"}
                  </label>
                  {!isGratis && (
                    <span className="text-[11px] text-gray-400">
                      Mendukung format # Judul, ## Subjudul, dan - poin
                    </span>
                  )}
                </div>
                <textarea
                  rows={isGratis ? 3 : 10}
                  disabled={!isEditingInfo}
                  value={isEditingInfo ? editForm.tentang_tes : paket.tentang_tes || ""}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, tentang_tes: e.target.value }))}
                  placeholder="Keterangan tentang tes belum diisi."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm leading-relaxed transition focus:outline-none ${
                    !isEditingInfo
                      ? "bg-gray-50/80 border-gray-200/80 text-gray-700 cursor-default resize-none"
                      : "bg-white border-gray-300 text-gray-900 focus:border-[#561269]"
                  }`}
                />
              </div>
            </div>
          </form>

          {/* Card 2: Spesifikasi Instrumen (Read-Only) */}
          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Spesifikasi Instrumen
              </h3>
            </div>

            <div className="space-y-5 text-xs sm:text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                <div>
                  <span className="text-xs font-medium text-gray-400 block mb-1">Alat Ukur</span>
                  <p className="font-semibold text-gray-900 leading-snug">
                    {alatUkur?.nama || "Instrumen Psikometri Baku"}
                  </p>
                </div>

                <div>
                  <span className="text-xs font-medium text-gray-400 block mb-1">Jenis Akses</span>
                  <p className="font-semibold text-gray-900">{isGratis ? "Gratis" : "Berbayar"}</p>
                </div>

                <div>
                  <span className="text-xs font-medium text-gray-400 block mb-1">Alur Hasil</span>
                  <p className="font-semibold text-gray-900">
                    {!isGratis ? "Offline / Via Admin" : "Otomatis Sistem"}
                  </p>
                </div>

                <div>
                  <span className="text-xs font-medium text-gray-400 block mb-1">Target Usia</span>
                  <p className="font-semibold text-gray-900 leading-snug">
                    {alatUkur?.targetResponden || alatUkur?.targetUsia || "Remaja & Dewasa"}
                  </p>
                </div>

                {isGratis && (
                  <div>
                    <span className="text-xs font-medium text-gray-400 block mb-1">Jumlah Soal</span>
                    <p className="font-semibold text-gray-900">{soalList.length} Butir Soal</p>
                  </div>
                )}
              </div>

              {isGratis && (
                <div className="border-t border-gray-100 pt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-gray-400">
                    Dimensi yang Diukur
                  </span>
                  {dimensiList.length > 0 && (
                    <span className="text-xs text-gray-400 font-medium">
                      {dimensiList.length} Dimensi / Subskala
                    </span>
                  )}
                </div>
                {dimensiList.length > 0 ? (
                  <div className="overflow-x-auto rounded-2xl border border-gray-200/80 bg-white">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-gray-50">
                        <tr className="border-b border-gray-200 text-gray-500 font-semibold text-[11px] uppercase tracking-wider">
                          <th scope="col" className="px-4 py-3 w-12">No</th>
                          <th scope="col" className="px-4 py-3 w-56">Dimensi / Subskala</th>
                          <th scope="col" className="px-4 py-3">Deskripsi</th>
                          <th scope="col" className="px-4 py-3 w-28 whitespace-nowrap">Jumlah Butir</th>
                          <th scope="col" className="px-4 py-3 w-32 whitespace-nowrap">Rentang Skor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {dimensiList.map((dim, idx) => (
                          <tr key={idx} className="hover:bg-gray-50/40 transition-colors">
                            <td className="px-4 py-3 font-mono text-gray-400 align-top">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 font-bold text-gray-900 align-top">
                              {dim.nama}
                            </td>
                            <td className="px-4 py-3 text-gray-600 text-xs leading-relaxed align-top">
                              {dim.deskripsi || "—"}
                            </td>
                            <td className="px-4 py-3 text-gray-800 font-semibold whitespace-nowrap align-top">
                              {dim.jumlahSoal} Butir
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-gray-900 whitespace-nowrap align-top">
                              {dim.skorMin}–{dim.skorMax}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <span className="text-gray-500">Skala Tunggal (Unidimensi)</span>
                )}
                </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* ==================================================================== */}
        {/* 3. DAFTAR SOAL */}
        {/* ==================================================================== */}
        {isGratis && activeTab === "soal" && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {paginatedSoalList.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-2xl border border-gray-200/80 text-gray-400 space-y-2">
                <ListOrdered className="w-8 h-8 mx-auto text-gray-300" />
                <p className="text-sm font-semibold">Belum ada butir soal yang terdaftar pada paket ini.</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs divide-y divide-gray-100 overflow-hidden">
                {paginatedSoalList.map((soal) => {
                  const opsiList = soal.pilihan_jawaban || [];

                  return (
                    <div key={soal.id} className="p-5 sm:p-6 space-y-3 hover:bg-gray-50/30 transition">
                      {/* Nomor soal & Urutan soal */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-baseline gap-3">
                          <span className="font-mono text-sm font-bold text-[#561269]">
                            {String(soal.urutan).padStart(2, "0")}.
                          </span>
                          {/* Pertanyaan */}
                          <h4 className="text-sm sm:text-base font-semibold text-gray-900 leading-snug">
                            {soal.pertanyaan}
                          </h4>
                        </div>
                      </div>

                      {/* Pilihan jawaban */}
                      <div className="pl-7 grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                        {opsiList.map((opsi, optIdx) => (
                          <div
                            key={opsi.id || optIdx}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-gray-50/70 text-gray-700"
                          >
                            <span className="truncate">
                              <span className="font-bold text-gray-400 mr-1.5">{String.fromCharCode(65 + optIdx)}.</span>
                              {opsi.teks_jawaban}
                            </span>
                            <span className="font-mono font-bold text-[#561269] shrink-0">
                              +{opsi.bobot}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Soal */}
            {totalPagesSoal > 1 && (
              <div className="flex items-center justify-between bg-white px-5 py-3 rounded-xl border border-gray-200/80 shadow-xs">
                <span className="text-xs text-gray-500 font-medium">
                  Halaman <span className="font-bold text-gray-900">{currentPageSoal}</span> dari{" "}
                  <span className="font-bold text-gray-900">{totalPagesSoal}</span>
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPageSoal((p) => Math.max(1, p - 1))}
                    disabled={currentPageSoal === 1}
                    className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition"
                    aria-label="Halaman Sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {Array.from({ length: totalPagesSoal }, (_, i) => i + 1)
                    .filter(
                      (p) =>
                        p === 1 ||
                        p === totalPagesSoal ||
                        Math.abs(p - currentPageSoal) <= 1
                    )
                    .map((p, idx, arr) => {
                      const prev = arr[idx - 1];
                      return (
                        <React.Fragment key={p}>
                          {prev && p - prev > 1 && (
                            <span className="px-1 text-gray-400 text-xs">...</span>
                          )}
                          <button
                            type="button"
                            onClick={() => setCurrentPageSoal(p)}
                            className={`w-7 h-7 rounded-lg text-xs font-bold transition cursor-pointer ${
                              currentPageSoal === p
                                ? "bg-[#561269] text-white"
                                : "text-gray-600 hover:bg-gray-100"
                            }`}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}

                  <button
                    type="button"
                    onClick={() => setCurrentPageSoal((p) => Math.min(totalPagesSoal, p + 1))}
                    disabled={currentPageSoal === totalPagesSoal}
                    className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition"
                    aria-label="Halaman Selanjutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* 4. SKORING & INTERPRETASI */}
        {/* ==================================================================== */}
        {isGratis && activeTab === "skoring_interpretasi" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* 1. Konfigurasi Skoring */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 sm:p-8 space-y-6">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Konfigurasi Skoring
                </h3>
              </div>

              <dl className="divide-y divide-gray-100 text-xs sm:text-sm">
                {/* Rentang skor total */}
                <div className="py-3.5 sm:grid sm:grid-cols-3 sm:gap-4 first:pt-0">
                  <dt className="font-medium text-gray-400">Rentang Skor Total</dt>
                  <dd className="mt-1 sm:col-span-2 sm:mt-0 font-bold text-gray-900">
                    {alatUkur?.rentangSkorTotal || (soalList.length > 0 ? `0 – ${soalList.length * 3}` : "—")}
                  </dd>
                </div>

                {/* Ambang Batas Klinis (Cut-off) jika ada */}
                {alatUkur?.cutoff && (
                  <div className="py-3.5 sm:grid sm:grid-cols-3 sm:gap-4">
                    <dt className="font-medium text-gray-400">Cut-off</dt>
                    <dd className="mt-1 sm:col-span-2 sm:mt-0 text-gray-800 font-semibold">
                      {alatUkur.cutoff}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {/* 2. Kategori Hasil & Deskripsi Interpretasi */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    Kategori Hasil &amp; Deskripsi Interpretasi
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 font-medium">
                    {activeInterpretasiList.length} Kategori
                  </span>
                  {isEditingInterpretasi ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftInterpretasi(interpretasiList);
                          setIsEditingInterpretasi(false);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (paket?.id) {
                            await psikotesService.updateInterpretasi(paket.id, draftInterpretasi);
                          }
                          setIsEditingInterpretasi(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#EAB308] text-gray-950 hover:bg-[#CA8A04] transition shadow-xs cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Simpan
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditingInterpretasi(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#EAB308] text-gray-950 hover:bg-[#CA8A04] transition shadow-xs cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit Interpretasi
                    </button>
                  )}
                </div>
              </div>

              {activeInterpretasiList.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">
                  Belum ada data interpretasi yang tersimpan untuk paket ini.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-gray-200/80 bg-white admin-table-scrollbar max-h-[500px] overflow-y-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="sticky top-0 z-10 bg-gray-50">
                      <tr className="border-b border-gray-200 bg-gray-50 text-gray-500 font-semibold text-[11px] uppercase tracking-wider">
                        <th scope="col" className="px-6 py-3.5 w-32 whitespace-nowrap sticky top-0 bg-gray-50 z-10">
                          Rentang Skor
                        </th>
                        <th scope="col" className="px-6 py-3.5 w-48 whitespace-nowrap sticky top-0 bg-gray-50 z-10">
                          Kategori
                        </th>
                        <th scope="col" className="px-6 py-3.5 sticky top-0 bg-gray-50 z-10">
                          Deskripsi Interpretasi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {activeInterpretasiList.map((inter, idx) => (
                        <tr
                          key={inter.id || idx}
                          className="hover:bg-gray-50/40 transition-colors"
                        >
                          {/* Rentang Skor */}
                          <td className="px-6 py-4 font-mono font-bold text-gray-900 whitespace-nowrap align-top">
                            {inter.min_skor} – {inter.max_skor}
                          </td>

                          {/* Kategori Hasil */}
                          <td className="px-6 py-4 align-top">
                            <span className="font-bold text-gray-900 text-sm block">
                              {inter.judul || inter.grade}
                            </span>
                            {inter.grade && inter.judul && inter.grade !== inter.judul && (
                              <span className="text-xs text-gray-400 block mt-0.5">
                                Tingkat: {inter.grade}
                              </span>
                            )}
                          </td>

                          {/* Deskripsi */}
                          <td className="px-6 py-4 text-gray-700 leading-relaxed align-top">
                            {isEditingInterpretasi ? (
                              <div className="space-y-1.5">
                                <textarea
                                  rows={10}
                                  value={inter.deskripsi || ""}
                                  onChange={(e) => {
                                    const next = [...draftInterpretasi];
                                    next[idx] = { ...inter, deskripsi: e.target.value };
                                    setDraftInterpretasi(next);
                                  }}
                                  placeholder="Tulis deskripsi interpretasi (tekan Enter 2x untuk paragraf baru)..."
                                  className="w-full min-h-[220px] px-3 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-gray-700 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                                />
                                <p className="text-[11px] text-gray-400">
                                  Tips: Tekan Enter 2 kali untuk membuat paragraf baru.
                                </p>
                              </div>
                            ) : (
                              <div className="text-xs sm:text-sm text-gray-700 leading-relaxed space-y-2 whitespace-pre-line">
                                {(inter.deskripsi || "Tidak ada keterangan interpretasi.")
                                  .split(/\r?\n\s*\r?\n/)
                                  .map((p) => p.trim())
                                  .filter(Boolean)
                                  .map((para, pIdx) => (
                                    <p key={pIdx}>{para}</p>
                                  ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Modal Konfirmasi Keamanan Beralih ke Draf (Poin 1) ── */}
      {isConfirmDraftOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden font-poppins">
            {/* Header / Close */}
            <div className="p-6 pb-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      activeParticipants > 0
                        ? "bg-amber-100 text-amber-700"
                        : "bg-purple-100 text-[#561269]"
                    }`}
                  >
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900">
                      Nonaktifkan Paket
                    </h3>
                    <p className="text-xs text-gray-500">
                      Ubah status paket menjadi Nonaktif
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !isUpdatingStatus && setIsConfirmDraftOpen(false)}
                  disabled={isUpdatingStatus}
                  className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition cursor-pointer"
                  title="Tutup dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Konten Peringatan */}
              <div className="mt-4 text-xs sm:text-sm text-gray-600 leading-relaxed space-y-3">
                {activeParticipants > 0 ? (
                  <div className="p-3.5 bg-amber-50/90 border border-amber-200/80 rounded-xl text-amber-900 text-xs leading-relaxed space-y-1.5">
                    <p className="font-semibold flex items-center gap-1.5 text-amber-800">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>{activeParticipants} Peserta Sedang Mengikuti Tes</span>
                    </p>
                    <p className="text-amber-700">
                      Saat ini terdapat peserta yang sedang mengerjakan tes ini. Mengubah status menjadi <strong>Nonaktif</strong> akan menyembunyikan paket dari katalog publik, namun peserta yang sedang berlangsung tetap dapat menyelesaikan tesnya hingga selesai.
                    </p>
                  </div>
                ) : (
                  <p>
                    Apakah Anda yakin ingin menonaktifkan paket <strong>&ldquo;{paket.judul}&rdquo;</strong>? Paket ini tidak akan muncul di katalog publik dan klien tidak dapat memulai sesi tes baru.
                  </p>
                )}
              </div>
            </div>

            {/* Footer Aksi */}
            <div className="p-4 bg-gray-50/80 border-t border-gray-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsConfirmDraftOpen(false)}
                disabled={isUpdatingStatus}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 transition cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => executeToggleStatus("DRAFT")}
                disabled={isUpdatingStatus}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
              >
                {isUpdatingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Nonaktifkan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
