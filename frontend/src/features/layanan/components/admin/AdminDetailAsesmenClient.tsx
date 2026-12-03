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
  Plus,
  Trash2,
  CloudUpload,
  X,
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

function toStringArray(arr: unknown): string[] {
  return Array.isArray(arr) ? arr.map((s) => String(s || "")).filter((s) => s.trim().length > 0) : [];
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
    manfaatOnline: [] as string[],
    manfaatOffline: [] as string[],
    panduanOnline: [] as string[],
    panduanOffline: [] as string[],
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
      manfaatOnline: toStringArray(t?.manfaat_online || t?.manfaat),
      manfaatOffline: toStringArray(t?.manfaat_offline || t?.manfaat),
      panduanOnline: toStringArray(t?.panduan || t?.guidelines || t?.asesmen?.panduan),
      panduanOffline: toStringArray(t?.panduan_offline || t?.asesmen?.panduan_offline),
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

  const handleListChange = (
    key: "manfaatOnline" | "manfaatOffline" | "panduanOnline" | "panduanOffline",
    index: number,
    value: string
  ) => {
    setForm((prev) => {
      const next = [...prev[key]];
      next[index] = value;
      return { ...prev, [key]: next };
    });
  };

  const handleListAdd = (key: "manfaatOnline" | "manfaatOffline" | "panduanOnline" | "panduanOffline") => {
    setForm((prev) => ({ ...prev, [key]: [...prev[key], ""] }));
  };

  const handleListRemove = (
    key: "manfaatOnline" | "manfaatOffline" | "panduanOnline" | "panduanOffline",
    index: number
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, idx) => idx !== index),
    }));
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

      const cleanList = (arr: string[]) => arr.map((s) => s.trim()).filter(Boolean);

      const tarifTenagaAhli = {
        ...((layanan.tarif_tenaga_ahli as Record<string, any>) || {}),
        id_paket_psikotes: form.isOnline && form.idPaketPsikotes ? form.idPaketPsikotes : null,
        durasi: form.durasi.trim() || null,
        cakupan: form.cakupan.trim() || null,
        sasaran: form.sasaran.trim() || null,
        manfaat_online: cleanList(form.manfaatOnline),
        manfaat_offline: cleanList(form.manfaatOffline),
        panduan: cleanList(form.panduanOnline),
        panduan_offline: cleanList(form.panduanOffline),
        online: form.isOnline ? onlineVal : null,
        offline: form.isOffline ? { weekday: wkVal, weekend: wkndVal } : null,
        asesmen: {
          id_paket_psikotes: form.isOnline && form.idPaketPsikotes ? form.idPaketPsikotes : null,
          durasi: form.durasi.trim() || null,
          cakupan: form.cakupan.trim() || null,
          sasaran: form.sasaran.trim() || null,
          panduan: cleanList(form.panduanOnline),
          panduan_offline: cleanList(form.panduanOffline),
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

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center font-poppins">
        <Loader2 className="w-8 h-8 animate-spin text-[#561269] mb-3" />
        <p className="text-xs sm:text-sm font-medium text-gray-500">Memuat detail layanan asesmen...</p>
      </div>
    );
  }

  if (errorMessage || !layanan) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white rounded-3xl border border-red-100 p-8 text-center font-poppins space-y-4 shadow-xs">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <h2 className="text-lg font-bold text-gray-900">Layanan Tidak Ditemukan</h2>
        <p className="text-xs sm:text-sm text-gray-500">{errorMessage}</p>
        <Link
          href="/admin/layanan?category=05"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#561269] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Layanan</span>
        </Link>
      </div>
    );
  }

  const matchedPaketName = paketOptions.find((p) => p.id === form.idPaketPsikotes)?.judul;

  const renderEditableList = (
    title: string,
    key: "manfaatOnline" | "manfaatOffline" | "panduanOnline" | "panduanOffline",
    placeholder: string
  ) => {
    const list = form[key];
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-gray-700">{title}</label>
          {isEditing && (
            <button
              type="button"
              onClick={() => handleListAdd(key)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#561269] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Poin</span>
            </button>
          )}
        </div>
        {isEditing ? (
          <div className="space-y-2">
            {list.length === 0 && (
              <p className="text-xs text-gray-400 italic">Belum ada poin. Klik &ldquo;Tambah Poin&rdquo; untuk menambahkan.</p>
            )}
            {list.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400 w-5 text-center shrink-0">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => handleListChange(key, idx, e.target.value)}
                  placeholder={placeholder}
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs text-gray-800 focus:outline-none focus:border-[#561269]"
                />
                <button
                  type="button"
                  onClick={() => handleListRemove(key, idx)}
                  className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : list.length > 0 ? (
          <ul className="space-y-1.5 text-xs text-gray-700">
            {list.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-bold text-[#561269] shrink-0">{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-gray-400 italic">Belum diisi di database.</p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 font-poppins pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-5 right-5 z-50 max-w-md p-4 rounded-2xl shadow-xl flex items-start gap-3 animate-in slide-in-from-top-4 duration-300 ${
            toastMessage.type === "error" ? "bg-rose-700 text-white" : "bg-emerald-700 text-white"
          }`}
        >
          {toastMessage.type === "error" ? (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span className="text-xs font-semibold flex-1">{toastMessage.text}</span>
          <button type="button" onClick={() => setToastMessage(null)} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/layanan?category=05"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-[#561269] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Layanan Asesmen</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">
            {layanan.nama}
          </h1>
          <p className="text-xs text-gray-500">
            Pengaturan detail layanan asesmen (Online &amp; Offline) yang tampil di halaman publik.
          </p>
        </div>

        <Link
          href={`/asesmen?paket=${encodeURIComponent(layanan.id)}` as any}
          target="_blank"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 shadow-2xs self-start sm:self-auto"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Lihat Halaman Publik</span>
        </Link>
      </div>

      {/* Card 1: Informasi Layanan (Dapat Diedit) */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <h2 className="text-base font-bold text-gray-900">Informasi Layanan Asesmen</h2>

          {isEditing ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  syncFormFromData(layanan);
                  setIsEditing(false);
                }}
                disabled={isSaving}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#561269] hover:bg-[#430d52] cursor-pointer disabled:opacity-60"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isSaving ? "Menyimpan..." : "Simpan Perubahan"}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 shadow-2xs cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-gray-500" />
              <span>Edit Informasi</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Nama & Status */}
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-gray-400 block mb-1">Nama Layanan Asesmen</label>
              {isEditing ? (
                <input
                  type="text"
                  value={form.nama}
                  onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm font-semibold text-gray-900 focus:outline-none focus:border-[#561269]"
                  required
                />
              ) : (
                <p className="text-sm sm:text-base font-bold text-gray-900">{layanan.nama}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-gray-400 block mb-1">Status</label>
                {isEditing ? (
                  <select
                    value={form.aktif ? "AKTIF" : "NONAKTIF"}
                    onChange={(e) => setForm((p) => ({ ...p, aktif: e.target.value === "AKTIF" }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-800"
                  >
                    <option value="AKTIF">Aktif</option>
                    <option value="NONAKTIF">Nonaktif</option>
                  </select>
                ) : (
                  <p className="text-xs font-bold text-gray-800">{layanan.aktif ? "Aktif" : "Nonaktif"}</p>
                )}
              </div>

              <div>
                <label className="text-xs font-medium text-gray-400 block mb-1">Metode Pelaksanaan</label>
                {isEditing ? (
                  <div className="flex items-center gap-4 pt-1.5 text-xs font-semibold text-gray-700">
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
                  <p className="text-xs font-bold text-gray-800">{layanan.metode}</p>
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-400 block mb-1">Tentang Layanan / Deskripsi</label>
              {isEditing ? (
                <textarea
                  rows={4}
                  value={form.deskripsi}
                  onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-gray-800 leading-relaxed focus:outline-none focus:border-[#561269]"
                />
              ) : (
                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {layanan.deskripsi || "-"}
                </p>
              )}
            </div>
          </div>

          {/* Banner 16:9 */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-gray-400 block">Banner Layanan (16:9)</label>
            <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center">
              {form.bannerUrl ? (
                <img src={form.bannerUrl} alt={form.nama} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs text-gray-400">Belum ada banner di database</span>
              )}
            </div>
            {isEditing && (
              <div className="flex items-center gap-2 pt-1">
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
        </div>

        {/* Tarif & Paket Soal + Spesifikasi */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-gray-100">
          <div>
            <label className="text-xs font-medium text-gray-400 block mb-1">Tarif Online</label>
            {isEditing ? (
              <PriceInputField
                value={form.hargaOnline}
                onChange={(val) => setForm((p) => ({ ...p, hargaOnline: val }))}
                placeholder="350.000"
              />
            ) : (
              <p className="text-sm font-bold text-gray-900">
                {form.isOnline ? formatRupiah(form.hargaOnline) : "Nonaktif"}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-gray-400 block mb-1">Tarif Offline (Weekday / Weekend)</label>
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
              <p className="text-sm font-bold text-gray-900">
                {form.isOffline
                  ? `${formatRupiah(form.hargaWeekday)} / ${formatRupiah(form.hargaWeekend)}`
                  : "Nonaktif"}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-gray-400 block mb-1">
              Instrumen / Paket Soal Online
            </label>
            {isEditing ? (
              <select
                value={form.idPaketPsikotes}
                onChange={(e) => setForm((p) => ({ ...p, idPaketPsikotes: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-800"
              >
                <option value="">-- Otomatis (Cocokkan Judul / Terbaru) --</option>
                {paketOptions.map((pk) => (
                  <option key={pk.id} value={pk.id}>
                    {pk.judul}
                    {pk.status && String(pk.status).toUpperCase() !== "PUBLISHED" ? ` (${pk.status})` : ""}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs sm:text-sm font-bold text-gray-900">
                {matchedPaketName || "Otomatis (Cocokkan Judul / Terbaru)"}
              </p>
            )}
          </div>
        </div>

        {/* Durasi, Cakupan, Sasaran */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-gray-100">
          <div>
            <label className="text-xs font-medium text-gray-400 block mb-1">Estimasi Durasi Sesi (Offline)</label>
            {isEditing ? (
              <input
                type="text"
                value={form.durasi}
                onChange={(e) => setForm((p) => ({ ...p, durasi: e.target.value }))}
                placeholder="Contoh: 45 - 60 Menit"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-gray-800"
              />
            ) : (
              <p className="text-xs font-semibold text-gray-800">{form.durasi || "-"}</p>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-gray-400 block mb-1">Cakupan Instrumen</label>
            {isEditing ? (
              <input
                type="text"
                value={form.cakupan}
                onChange={(e) => setForm((p) => ({ ...p, cakupan: e.target.value }))}
                placeholder="Contoh: Tes Psikometri Terstandar"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-gray-800"
              />
            ) : (
              <p className="text-xs font-semibold text-gray-800">{form.cakupan || "-"}</p>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-gray-400 block mb-1">Sasaran Peserta</label>
            {isEditing ? (
              <input
                type="text"
                value={form.sasaran}
                onChange={(e) => setForm((p) => ({ ...p, sasaran: e.target.value }))}
                placeholder="Contoh: Individu, Siswa, Mahasiswa, & Profesional"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-gray-800"
              />
            ) : (
              <p className="text-xs font-semibold text-gray-800">{form.sasaran || "-"}</p>
            )}
          </div>
        </div>

        {/* Manfaat & Panduan (Online & Offline) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-100">
          {renderEditableList("Manfaat Metode Online", "manfaatOnline", "Contoh: Laporan Psikogram Digital (PDF)")}
          {renderEditableList("Manfaat Metode Offline", "manfaatOffline", "Contoh: Wawancara & Observasi Klinis")}
          {renderEditableList("Panduan Pengerjaan Online", "panduanOnline", "Contoh: Siapkan koneksi internet stabil")}
          {renderEditableList("Panduan Sesi Tatap Muka (Offline)", "panduanOffline", "Contoh: Hadir 15 menit sebelum sesi")}
        </div>
      </form>
    </div>
  );
}
