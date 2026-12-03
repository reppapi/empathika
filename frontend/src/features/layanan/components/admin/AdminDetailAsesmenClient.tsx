"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Loader2,
  ExternalLink,
  CloudUpload,
  Package,
} from "lucide-react";
import { layananService, type LayananApiResponse } from "@/services/layanan.service";
import { psikotesService } from "@/services/psikotes.service";
import { processAndUploadImage } from "@/lib/imageCompressor";

function PriceInputField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative flex items-center">
      <span className="absolute left-3 text-xs font-bold text-gray-400">Rp</span>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, "");
          onChange(digits ? parseInt(digits, 10).toLocaleString("id-ID") : "");
        }}
        placeholder={placeholder}
        className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm font-semibold text-gray-900 focus:outline-none focus:border-[#561269]"
      />
    </div>
  );
}

interface Props {
  layananId: string;
}

function parseNum(val: any): number {
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const str = String(val).trim().replace(/[,.]00$/, "");
  const cleaned = str.replace(/[^0-9]/g, "");
  return parseInt(cleaned || "0", 10);
}

function formatInputNum(val: any): string {
  const n = parseNum(val);
  return n > 0 ? n.toLocaleString("id-ID") : "";
}

function formatRupiah(val: any): string {
  const n = parseNum(val);
  return `Rp ${n.toLocaleString("id-ID")}`;
}

function formatDateIndo(dateStr?: string): string {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

export default function AdminDetailAsesmenClient({ layananId }: Props) {
  const [layanan, setLayanan] = useState<LayananApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [paketOptions, setPaketOptions] = useState<Array<{ id: string; judul: string; status?: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Editable form state
  const [form, setForm] = useState({
    nama: "",
    aktif: true,
    isOnline: true,
    isOffline: true,
    deskripsi: "",
    bannerUrl: "",
    hargaOnline: "",
    hargaWeekday: "",
    hargaWeekend: "",
    idPaketPsikotes: "",
    durasi: "",
    cakupan: "",
    sasaran: "",
  });

  const syncFormFromData = (item: LayananApiResponse) => {
    const t = (item.tarif_tenaga_ahli as any) || {};
    const mLower = String(item.metode || "").toLowerCase();
    const hasOnline = mLower.includes("online") || mLower.includes("keduanya") || mLower === "semua";
    const hasOffline = mLower.includes("offline") || mLower.includes("keduanya") || mLower === "semua";

    const rawOnline = t?.asesmen?.online ?? t?.online ?? (!hasOffline && hasOnline ? item.harga_weekday : 0);
    const rawWk = t?.asesmen?.offline?.weekday ?? t?.offline?.weekday ?? item.harga_weekday;
    const rawWknd = t?.asesmen?.offline?.weekend ?? t?.offline?.weekend ?? item.harga_weekend;

    setForm({
      nama: item.nama || "",
      aktif: item.aktif !== false,
      isOnline: hasOnline || (!hasOnline && !hasOffline),
      isOffline: hasOffline || (!hasOnline && !hasOffline),
      deskripsi: item.deskripsi || "",
      bannerUrl: item.banner_url || "",
      hargaOnline: formatInputNum(rawOnline),
      hargaWeekday: formatInputNum(rawWk),
      hargaWeekend: formatInputNum(rawWknd),
      idPaketPsikotes: String(t?.id_paket_psikotes || t?.asesmen?.id_paket_psikotes || ""),
      durasi: String(t?.durasi || t?.asesmen?.durasi || ""),
      cakupan: String(t?.cakupan || t?.questions || t?.asesmen?.cakupan || ""),
      sasaran: String(t?.sasaran || t?.target_audience || t?.asesmen?.sasaran || ""),
    });
  };

  const fetchDetail = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await layananService.getById(layananId);
      if (res && res.success && res.data) {
        setLayanan(res.data);
        syncFormFromData(res.data);
      } else {
        setErrorMessage("Data layanan asesmen tidak ditemukan di database.");
      }
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || "Gagal mengambil detail layanan asesmen.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (layananId) fetchDetail();
    psikotesService
      .getList({ status: "ALL", include_draft: true })
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : [];
        const paid = raw.filter((p: any) => String(p.jenis_akses || "").toUpperCase() === "BERBAYAR");
        setPaketOptions(
          paid.map((p: any) => ({
            id: String(p.id),
            judul: String(p.judul || "Paket Psikotes"),
            status: p.status,
          }))
        );
      })
      .catch(() => {});
  }, [layananId]);

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await processAndUploadImage(file, {
        maxWidth: 1200,
        maxHeight: 675,
        quality: 0.85,
      });
      setForm((prev) => ({ ...prev, bannerUrl: result.url }));
    } catch (err: any) {
      showToast(err?.message || "Gagal mengunggah gambar banner.", "error");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!layanan) return;

    if (!form.nama.trim()) {
      showToast("Nama layanan asesmen wajib diisi.", "error");
      return;
    }
    if (!form.isOnline && !form.isOffline) {
      showToast("Pilih minimal satu metode pelaksanaan (Online atau Offline).", "error");
      return;
    }

    setIsSaving(true);
    try {
      const onlineVal = parseNum(form.hargaOnline);
      const wkVal = parseNum(form.hargaWeekday);
      const wkndVal = parseNum(form.hargaWeekend) || wkVal;

      const metodeStr =
        form.isOnline && form.isOffline
          ? "Online & Offline"
          : form.isOnline
            ? "Online"
            : "Offline";

      const tarifTenagaAhli = {
        ...((layanan.tarif_tenaga_ahli as Record<string, any>) || {}),
        id_paket_psikotes: form.isOnline && form.idPaketPsikotes ? form.idPaketPsikotes : null,
        durasi: form.durasi.trim() || null,
        cakupan: form.cakupan.trim() || null,
        sasaran: form.sasaran.trim() || null,
        online: form.isOnline ? onlineVal : null,
        offline: form.isOffline ? { weekday: wkVal, weekend: wkndVal } : null,
        asesmen: {
          id_paket_psikotes: form.isOnline && form.idPaketPsikotes ? form.idPaketPsikotes : null,
          durasi: form.durasi.trim() || null,
          cakupan: form.cakupan.trim() || null,
          sasaran: form.sasaran.trim() || null,
          online: form.isOnline ? onlineVal : null,
          offline: form.isOffline ? { weekday: wkVal, weekend: wkndVal } : null,
        },
      };

      const payload = {
        nama: form.nama.trim(),
        kategori: "ASESMEN",
        metode: metodeStr,
        deskripsi: form.deskripsi.trim(),
        harga_weekday: form.isOffline ? wkVal || onlineVal : onlineVal,
        harga_weekend: form.isOffline ? wkndVal || onlineVal : onlineVal,
        banner_url: form.bannerUrl.trim() || null,
        aktif: form.aktif,
        tarif_tenaga_ahli: tarifTenagaAhli,
      };

      const res = await layananService.update(layanan.id, payload);
      if (res && res.success && res.data) {
        setLayanan(res.data);
        syncFormFromData(res.data);
        setIsEditing(false);
        showToast("Detail layanan asesmen berhasil disimpan ke database.");
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("layanan_updated"));
        }
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal menyimpan perubahan layanan.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const handleToggleAktif = async () => {
    if (!layanan) return;
    setIsUpdatingStatus(true);
    const nextAktif = !layanan.aktif;
    const nextStatus = nextAktif ? "Aktif" : "Nonaktif";
    try {
      const res = await layananService.update(layanan.id, {
        aktif: nextAktif,
        status: nextStatus,
      });
      if (res && res.success && res.data) {
        setLayanan(res.data);
        setForm((p) => ({ ...p, aktif: nextAktif }));
        showToast(`Status paket asesmen berhasil diubah menjadi ${nextStatus}.`);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("layanan_updated"));
        }
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Gagal mengubah status paket asesmen.", "error");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center font-poppins">
        <Loader2 className="w-8 h-8 animate-spin text-[#561269] mb-3" />
        <p className="text-xs sm:text-sm font-medium text-gray-500">Memuat detail paket asesmen...</p>
      </div>
    );
  }

  if (errorMessage || !layanan) {
    return (
      <div className="p-8 max-w-xl mx-auto rounded-3xl bg-amber-50/80 border border-amber-200 text-center space-y-4 font-poppins my-12">
        <AlertCircle className="w-10 h-10 text-amber-600 mx-auto" />
        <h3 className="text-lg font-bold text-amber-900">Paket Asesmen Tidak Ditemukan</h3>
        <p className="text-sm text-amber-800">{errorMessage || "Data paket tidak tersedia."}</p>
        <Link
          href="/admin/psikotes?tab=paket"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#561269] text-white text-xs font-bold hover:bg-[#763E8B] transition shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog Paket</span>
        </Link>
      </div>
    );
  }

  const matchedPaketName = paketOptions.find((p) => p.id === form.idPaketPsikotes)?.judul;
  const isAktif = Boolean(layanan.aktif);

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

      {/* ── Header Atas: Konsisten dengan Detail Paket Psikotes ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/psikotes?tab=paket"
            className="p-2 bg-white rounded-xl border border-gray-200 text-gray-500 hover:text-[#561269] hover:bg-purple-50/40 transition shadow-xs shrink-0"
            title="Kembali ke Katalog Paket"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-snug truncate">
              Detail Paket Asesmen
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 font-medium truncate mt-0.5">
              {layanan.nama}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleToggleAktif}
            disabled={isUpdatingStatus}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 ${
              isAktif
                ? "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
                : "bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950"
            } ${isUpdatingStatus ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            {isUpdatingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isAktif ? "Nonaktifkan Paket" : "Aktifkan Paket"}</span>
          </button>
        </div>
      </div>

      {/* ── Tab Navigation Bar (Konsisten dengan Detail Paket Psikotes) ── */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-gray-200/80 pb-px scrollbar-none">
        <div className="flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-[#561269] text-[#561269] bg-purple-50/30 rounded-t-xl whitespace-nowrap shrink-0">
          <Package className="w-4 h-4" />
          <span>Informasi Paket</span>
        </div>
      </div>

      {/* ── Form Konten: 2 Card Persis Gaya Detail Paket Psikotes ── */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Card 1: Informasi Paket Layanan */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-gray-900">Informasi Paket Layanan</h3>

            {isEditing ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    syncFormFromData(layanan);
                    setIsEditing(false);
                  }}
                  disabled={isSaving}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 transition shadow-xs cursor-pointer disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#561269] hover:bg-[#430d52] transition shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSaving ? "Menyimpan..." : "Simpan Perubahan"}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 transition shadow-xs cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-gray-500" />
                <span>Edit Informasi</span>
              </button>
            )}
          </div>

          <div className="space-y-4 text-xs sm:text-sm">
            {/* Nama Paket Asesmen */}
            <div>
              <label className="text-xs font-medium text-gray-400 block mb-1">
                Nama Paket Asesmen
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={form.nama}
                  onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
                  placeholder="Masukkan nama paket asesmen"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm font-semibold text-gray-900 focus:outline-none focus:border-[#561269] transition"
                  required
                />
              ) : (
                <p className="font-bold text-gray-900 text-sm sm:text-base">{layanan.nama}</p>
              )}
            </div>

            {/* Tentang Layanan */}
            <div>
              <label className="text-xs font-medium text-gray-400 block mb-1">
                Tentang Layanan
              </label>
              {isEditing ? (
                <textarea
                  rows={4}
                  value={form.deskripsi}
                  onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
                  placeholder="Tuliskan penjelasan singkat tentang layanan asesmen untuk ditampilkan ke klien..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-gray-800 leading-relaxed focus:outline-none focus:border-[#561269] transition"
                />
              ) : (
                <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                  {layanan.deskripsi || "Keterangan tentang layanan belum diisi."}
                </p>
              )}
            </div>

            {/* Grid 3 Kolom: Harga Online, Harga Offline & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="text-xs font-medium text-gray-400 block mb-1">
                  Harga Online
                </label>
                {isEditing ? (
                  <PriceInputField
                    value={form.hargaOnline}
                    onChange={(val) => setForm((p) => ({ ...p, hargaOnline: val }))}
                    placeholder="350.000"
                  />
                ) : (
                  <p className={form.isOnline ? "font-extrabold text-gray-900" : "font-semibold text-gray-400"}>
                    {form.isOnline ? formatRupiah(form.hargaOnline) : "-"}
                  </p>
                )}
              </div>

              <div>
                <label className="text-xs font-medium text-gray-400 block mb-1">
                  Harga Offline (Weekday / Weekend)
                </label>
                {isEditing ? (
                  <div className="grid grid-cols-2 gap-2">
                    <PriceInputField
                      value={form.hargaWeekday}
                      onChange={(val) => setForm((p) => ({ ...p, hargaWeekday: val }))}
                      placeholder="Weekday"
                    />
                    <PriceInputField
                      value={form.hargaWeekend}
                      onChange={(val) => setForm((p) => ({ ...p, hargaWeekend: val }))}
                      placeholder="Weekend"
                    />
                  </div>
                ) : (
                  <p className={form.isOffline ? "font-extrabold text-gray-900" : "font-semibold text-gray-400"}>
                    {form.isOffline
                      ? `${formatRupiah(form.hargaWeekday)} / ${formatRupiah(form.hargaWeekend)}`
                      : "-"}
                  </p>
                )}
              </div>

              <div>
                <label className="text-xs font-medium text-gray-400 block mb-1">Status</label>
                {isEditing ? (
                  <select
                    value={form.aktif ? "AKTIF" : "NONAKTIF"}
                    onChange={(e) => setForm((p) => ({ ...p, aktif: e.target.value === "AKTIF" }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs sm:text-sm font-semibold text-gray-900 focus:outline-none focus:border-[#561269] transition"
                  >
                    <option value="AKTIF">Aktif</option>
                    <option value="NONAKTIF">Nonaktif</option>
                  </select>
                ) : (
                  <p className="font-semibold text-gray-900">
                    {layanan.aktif ? "Aktif" : "Nonaktif"}
                  </p>
                )}
              </div>
            </div>

            {/* Banner Layanan (16:9) */}
            <div className="border-t border-gray-100 pt-4 space-y-2.5">
              <span className="text-xs font-medium text-gray-400 block">
                Banner Layanan (16:9)
              </span>
              <div className="relative w-full max-w-md aspect-[16/9] rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center">
                {form.bannerUrl ? (
                  <img src={form.bannerUrl} alt={form.nama} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs text-gray-400">Belum ada banner di database</span>
                )}
              </div>
              {isEditing && (
                <div className="flex items-center gap-3 pt-1">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>Unggah Banner Baru</span>
                  </button>
                  {form.bannerUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, bannerUrl: "" }))}
                      className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      Hapus Banner
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Spesifikasi Layanan & Instrumen (Masih dalam 1 kotak yang sama) */}
            <div className="border-t border-gray-100 pt-5 space-y-4">
              <h4 className="text-sm font-bold text-gray-900">
                Spesifikasi Layanan &amp; Instrumen
              </h4>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <span className="text-xs font-medium text-gray-400 block mb-1">
                  Metode Pelaksanaan
                </span>
                {isEditing ? (
                  <div className="flex items-center gap-3 pt-1 text-xs font-semibold text-gray-700">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isOnline}
                        onChange={(e) => setForm((p) => ({ ...p, isOnline: e.target.checked }))}
                        className="accent-[#561269]"
                      />
                      <span>Online</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isOffline}
                        onChange={(e) => setForm((p) => ({ ...p, isOffline: e.target.checked }))}
                        className="accent-[#561269]"
                      />
                      <span>Offline</span>
                    </label>
                  </div>
                ) : (
                  <p className="font-semibold text-gray-900">{layanan.metode}</p>
                )}
              </div>

              <div>
                <span className="text-xs font-medium text-gray-400 block mb-1">
                  Instrumen Soal Online
                </span>
                {isEditing ? (
                  <select
                    value={form.idPaketPsikotes}
                    onChange={(e) => setForm((p) => ({ ...p, idPaketPsikotes: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-800 bg-white focus:outline-none focus:border-[#561269]"
                  >
                    <option value="">-- Pilih Instrumen --</option>
                    {paketOptions.map((pk) => (
                      <option key={pk.id} value={pk.id}>
                        {pk.judul}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-1">
                    <p className="font-semibold text-gray-900">
                      {matchedPaketName || "Instrumen Skrining Awal"}
                    </p>
                    {form.idPaketPsikotes && (
                      <Link
                        href={`/admin/psikotes/${form.idPaketPsikotes}` as any}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#561269] hover:underline"
                      >
                        <span>Kelola Soal</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <div>
                <span className="text-xs font-medium text-gray-400 block mb-1">
                  Estimasi Durasi
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={form.durasi}
                    onChange={(e) => setForm((p) => ({ ...p, durasi: e.target.value }))}
                    placeholder="45 - 60 Menit"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-gray-800 focus:outline-none focus:border-[#561269]"
                  />
                ) : (
                  <p className="font-semibold text-gray-900">{form.durasi || "-"}</p>
                )}
              </div>

              <div>
                <span className="text-xs font-medium text-gray-400 block mb-1">
                  Sasaran Peserta
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={form.sasaran}
                    onChange={(e) => setForm((p) => ({ ...p, sasaran: e.target.value }))}
                    placeholder="Individu, Siswa & Mahasiswa"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-gray-800 focus:outline-none focus:border-[#561269]"
                  />
                ) : (
                  <p className="font-semibold text-gray-900">{form.sasaran || "-"}</p>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
