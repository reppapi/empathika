/**
 * Modal Detail Peserta Psikotes (Executive Clean & Professional)
 * Desain modern, rapi, minimalis, dan bebas dari tumpukan kotak/printilan yang berantakan.
 */
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Download,
  Phone,
  Loader2,
  User,
  ShoppingBag,
  Send,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  UserCheck,
  MessageCircle,
} from "lucide-react";
import type {
  AdminPsikotesPeserta,
  AdminPsikologOption,
  JudulPsikotesItem,
} from "../../types/adminPsikotes";
import { formatToIndonesianPhone } from "@/components/shared/checkout/FormDataPeserta";

export interface ModalDetailPesertaProps {
  peserta: AdminPsikotesPeserta | null;
  judulList?: JudulPsikotesItem[];
  psikologList?: AdminPsikologOption[];
  onClose: () => void;
  onDownloadPdf?: (peserta: AdminPsikotesPeserta) => Promise<void> | void;
  onToggleWaStatus?: (bookingId: string, currentSent?: boolean) => void;
  onReleaseTicket?: (bookingId: string) => Promise<void> | void;
  onAssignPsikolog?: (bookingId: string, idPsikolog: string) => Promise<void> | void;
  isBiroContext?: boolean;
}

export default function ModalDetailPeserta({
  peserta,
  psikologList = [],
  onClose,
  onDownloadPdf,
  onToggleWaStatus,
  onReleaseTicket,
  onAssignPsikolog,
  isBiroContext = false,
  isSelesai: externalIsSelesai,
  currentStatus: externalCurrentStatus,
  onToggleSelesai,
  onSetStatus,
}: ModalDetailPesertaProps & {
  isSelesai?: boolean;
  currentStatus?: "BELUM_MULAI" | "MENUNGGU_REVIEW" | "SELESAI";
  onToggleSelesai?: () => void;
  onSetStatus?: (status: "BELUM_MULAI" | "MENUNGGU_REVIEW" | "SELESAI") => void;
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [showReleaseConfirm, setShowReleaseConfirm] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);
  const [selectedPsikologId, setSelectedPsikologId] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setPdfError(null);
    setIsDownloading(false);
    setShowReleaseConfirm(false);
    setIsReleasing(false);
    setSelectedPsikologId("");
    setIsAssigning(false);
  }, [peserta?.id]);

  if (!peserta || !mounted) return null;

  const isDass = Boolean(
    peserta.paket?.toLowerCase().includes("dass") ||
    peserta.paket?.toLowerCase().includes("depresi, kecemasan, dan stres")
  );
  const isNeedReview = Boolean(
    peserta.perlu_review_psikolog ||
    isDass ||
    peserta.paket?.toLowerCase().includes("mcmi") ||
    peserta.paket?.toLowerCase().includes("pola klinis") ||
    peserta.paket?.toLowerCase().includes("multiaxial")
  );

  const isMenungguReview =
    isNeedReview && (
      peserta.status === "Menunggu Review" ||
      (peserta as any).status_pengerjaan === "MENUNGGU_REVIEW"
    );
  const hasDigitalResult = Boolean(peserta.hasil);
  const isCompleted =
    !isMenungguReview &&
    (peserta.status === "Selesai" || hasDigitalResult);

  const handleDownloadClick = async () => {
    if (isDownloading) return;
    setPdfError(null);
    setIsDownloading(true);
    try {
      await onDownloadPdf?.(peserta);
    } catch (err) {
      console.error("[Admin PDF Download Error]", err);
      setPdfError("Gagal membuat file PDF laporan. Silakan coba lagi.");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleRelease = async () => {
    if (!peserta || !onReleaseTicket) return;
    setIsReleasing(true);
    try {
      await onReleaseTicket(String(peserta.id));
      setShowReleaseConfirm(false);
    } catch (err) {
      console.error("Gagal melepas tiket:", err);
    } finally {
      setIsReleasing(false);
    }
  };

  const handleAssign = async () => {
    if (!peserta || !onAssignPsikolog || !selectedPsikologId || isAssigning) return;
    setIsAssigning(true);
    try {
      await onAssignPsikolog(String(peserta.id), selectedPsikologId);
      setSelectedPsikologId("");
    } catch (err) {
      console.error("Gagal menugaskan psikolog:", err);
    } finally {
      setIsAssigning(false);
    }
  };

  // Helper nomor WhatsApp
  const toWaDigits = (phone: string | null | undefined): string => {
    if (!phone || phone === "—") return "";
    let digits = phone.replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) {
      digits = "62" + digits.slice(1);
    }
    return digits;
  };

  // Resolusi data peserta vs pembeli
  const hasPesertaData = Boolean(peserta.peserta && peserta.peserta.nama_lengkap);
  const namaPembeli = peserta.namaPemesan || peserta.nama;
  const noHpPembeli = peserta.noHpPemesan || peserta.noHp;
  const namaPeserta = peserta.peserta?.nama_lengkap || peserta.nama;
  const kodeBooking = peserta.kodeAkses || "";

  // Deteksi kategori peserta: Anak/Remaja (< 18 tahun atau memiliki data orang tua)
  const usiaNum =
    typeof peserta.peserta?.usia === "number"
      ? peserta.peserta.usia
      : peserta.usia
      ? Number(peserta.usia)
      : null;
  const isAnak =
    (usiaNum !== null && usiaNum < 18) ||
    peserta.peserta?.kategori_peserta === "ANAK" ||
    peserta.peserta?.kategori_peserta === "REMAJA" ||
    Boolean(peserta.peserta?.nama_orang_tua);

  const namaOrangTua = peserta.peserta?.nama_orang_tua?.trim() || "";
  const noHpOrangTua = peserta.peserta?.no_telepon_orang_tua?.trim() || "";

  const rawNoHpPeserta = (peserta.peserta as any)?.no_telepon?.trim() || "";
  const noHpPeserta =
    isAnak && rawNoHpPeserta && noHpOrangTua && toWaDigits(rawNoHpPeserta) === toWaDigits(noHpOrangTua)
      ? ""
      : rawNoHpPeserta;

  const waPembeliDigits = toWaDigits(noHpPembeli);
  const waPesertaDigits = toWaDigits(noHpPeserta);
  const waOrangTuaDigits = toWaDigits(noHpOrangTua);

  // Tanggal transaksi & batas akhir
  const parseDateSafe = (val: string | null | undefined): Date => {
    if (!val) return new Date();
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date() : d;
  };

  const trxDate = parseDateSafe(peserta.rawTanggal || peserta.tanggal);
  const tanggalTransaksiFormatted = trxDate.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const batasAkhirDate = new Date(trxDate.getTime() + 90 * 24 * 60 * 60 * 1000);
  const batasAkhirFormatted = batasAkhirDate.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Template Pesan WA Reminder
  const waReminderUrlPembeli = waPembeliDigits
    ? `https://wa.me/${waPembeliDigits}?text=${encodeURIComponent(
`Halo Kak ${namaPembeli}!

Kami ingin mengingatkan bahwa akses asesmen psikotes Kakak untuk paket ${peserta.paket} di Empathika telah aktif, namun belum diselesaikan.

- Tanggal transaksi: ${tanggalTransaksiFormatted}
- Batas akhir pengerjaan: ${batasAkhirFormatted}
- Kode Booking: ${kodeBooking || "Cek bukti transaksi"}
- Nomor WhatsApp: ${formatToIndonesianPhone(noHpPembeli)}

Silakan buka https://empathika.id untuk menyelesaikan asesmen Kakak ya. Terima kasih! 😊`
      )}`
    : null;

  // Template Pesan WA Hasil PDF
  const targetOrangTuaPhone = waOrangTuaDigits || (isAnak ? waPesertaDigits || waPembeliDigits : "");
  const templateHasilOrangTua = `Halo Bapak/Ibu ${namaOrangTua || `Wali dari ${namaPeserta}`},

Terima kasih telah mempercayakan proses asesmen psikologis ananda ${namaPeserta} kepada Empathika. Melalui pesan ini, kami sampaikan dokumen resmi hasil asesmen psikologis ananda.

Apabila ingin mendiskusikan hasil asesmen bersama psikolog kami, silakan hubungi tim Empathika kembali. Terima kasih!`;

  const waResultUrlOrangTua =
    isAnak && targetOrangTuaPhone
      ? `https://wa.me/${targetOrangTuaPhone}?text=${encodeURIComponent(templateHasilOrangTua)}`
      : null;

  const targetPesertaPhone = waPesertaDigits || waPembeliDigits;
  const templateHasilPeserta = `Halo Kak ${namaPeserta},

Terima kasih telah mempercayakan proses asesmen psikologis kepada Empathika. Melalui pesan ini, kami sampaikan dokumen resmi hasil asesmen psikologis Kakak.

Apabila ingin mendiskusikan hasil asesmen bersama psikolog kami, silakan hubungi tim Empathika kembali. Terima kasih!`;

  const waResultUrlPeserta = targetPesertaPhone
    ? `https://wa.me/${targetPesertaPhone}?text=${encodeURIComponent(templateHasilPeserta)}`
    : null;

  // Status Telaah & Psikolog
  const namaPsikolog = peserta.psikolog?.nama_gelar || peserta.psikolog?.nama || null;
  const noHpPsikolog = peserta.psikolog?.no_telepon || null;
  const waPsikologDigits = toWaDigits(noHpPsikolog);

  const keepDate = peserta.claimed_at
    ? new Date(peserta.claimed_at)
    : peserta.hasil?.tanggal_selesai
    ? new Date(peserta.hasil.tanggal_selesai)
    : null;

  const keepDateFormatted = keepDate
    ? keepDate.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  // SLA 72 Jam (3 Hari Kerja)
  const SLA_HOURS = 72;
  let slaStatus: "ON_TIME" | "NEAR_DEADLINE" | "OVERDUE" = "ON_TIME";
  let elapsedHours = 0;
  let remainingHours = SLA_HOURS;

  if (keepDate) {
    const elapsedMs = Math.max(0, Date.now() - keepDate.getTime());
    elapsedHours = Math.floor(elapsedMs / (1000 * 60 * 60));
    remainingHours = SLA_HOURS - elapsedHours;

    if (remainingHours <= 0) {
      slaStatus = "OVERDUE";
    } else if (remainingHours <= 24) {
      slaStatus = "NEAR_DEADLINE";
    } else {
      slaStatus = "ON_TIME";
    }
  }

  // Perhitungan batas telaah psikolog (3 hari kerja: Senin s.d. Sabtu, Minggu libur)
  const calculateDeadlineDate = (startDate: Date | null): Date | null => {
    if (!startDate) return null;
    const result = new Date(startDate.getTime());
    let added = 0;
    if (result.getDay() === 0) {
      result.setDate(result.getDate() + 1);
    }
    while (added < 3) {
      result.setDate(result.getDate() + 1);
      if (result.getDay() !== 0) {
        added++;
      }
    }
    return result;
  };

  const deadlineDate = keepDate ? calculateDeadlineDate(keepDate) : null;
  const deadlineFormatted = deadlineDate
    ? deadlineDate.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  const statusSlaUrgency =
    slaStatus === "OVERDUE"
      ? `telah melewati batas SLA (${Math.abs(remainingHours)} jam terlambat)`
      : slaStatus === "NEAR_DEADLINE"
      ? `sisa waktu ${remainingHours} jam lagi (Batas: ${deadlineFormatted || "3 hari kerja"})`
      : `sisa waktu ${Math.ceil(remainingHours / 24)} hari (Batas: ${deadlineFormatted || "3 hari kerja"})`;

  const waAssignMsgToPsikolog = `Halo Dok / Kak ${namaPsikolog || "Psikolog Empathika"},

Kami dari Admin Empathika menginformasikan bahwa Anda telah ditugaskan untuk menelaah hasil peserta berikut:
• Nama: ${namaPeserta}
• Paket: ${peserta.paket}
• Kode Booking: ${kodeBooking || "—"}
${keepDateFormatted ? `• Waktu Ditugaskan: ${keepDateFormatted}` : ""}
${deadlineFormatted ? `• Batas Review: ${deadlineFormatted}` : ""}

Silakan meninjau dan menerbitkan laporan resminya melalui portal psikolog ya Dok. Terima kasih banyak! 🙏`;

  const waMsgToPsikolog = `Halo Dok / Kak ${namaPsikolog || "Psikolog Empathika"},

Kami dari Admin Empathika ingin menanyakan tindak lanjut hasil asesmen psikotes untuk peserta:
• Nama: ${namaPeserta}
• Paket: ${peserta.paket}
• Kode Booking: ${kodeBooking || "—"}
${keepDateFormatted ? `• Waktu Ditugaskan: ${keepDateFormatted}` : ""}
${deadlineFormatted ? `• Batas Review: ${deadlineFormatted}` : ""}
• Status SLA: ${statusSlaUrgency}

Mohon kesediaannya untuk menuntaskan review dan menerbitkan laporan resminya via portal psikolog ya Dok. Terima kasih banyak! 🙏`;

  const waAssignPsikologUrl = waPsikologDigits
    ? `https://wa.me/${waPsikologDigits}?text=${encodeURIComponent(waAssignMsgToPsikolog)}`
    : `https://wa.me/?text=${encodeURIComponent(waAssignMsgToPsikolog)}`;

  const waPsikologUrl = waPsikologDigits
    ? `https://wa.me/${waPsikologDigits}?text=${encodeURIComponent(waMsgToPsikolog)}`
    : `https://wa.me/?text=${encodeURIComponent(waMsgToPsikolog)}`;

  const usiaPeserta = peserta.peserta?.usia ? `${peserta.peserta.usia} Tahun` : null;
  const genderPeserta = peserta.peserta?.jenis_kelamin || null;
  const tglLahirPeserta = peserta.peserta?.tanggal_lahir
    ? new Date(peserta.peserta.tanggal_lahir).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;
  const ttlPeserta = [peserta.peserta?.tempat_lahir, tglLahirPeserta].filter(Boolean).join(", ");
  const profesiPeserta = [peserta.peserta?.pendidikan, peserta.peserta?.pekerjaan]
    .filter(Boolean)
    .join(" · ");

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs transition-all duration-300 font-poppins"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-gray-100 max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================================================================= */}
        {/* 1. HEADER MODAL: Hanya tulisan "Detail Peserta"                   */}
        {/* ================================================================= */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          <h3 className="font-bold text-base text-gray-900 leading-tight">
            Detail Peserta
          </h3>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-50 hover:bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center transition cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ================================================================= */}
        {/* 2. BODY MODAL: Clean, Streamlined, No Visual Clutter              */}
        {/* ================================================================= */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 bg-white text-gray-800 text-xs">

          {/* ───────────────────────────────────────────────────────────── */}
          {/* A. STATUS TELAAH & REVIEWER (HERO BANNER RINGKAS & KONSISTEN) */}
          {/* ───────────────────────────────────────────────────────────── */}
          {!isBiroContext && isMenungguReview && hasDigitalResult ? (
            Boolean(peserta.id_psikolog || peserta.psikolog) ? (
              /* Sudah di-keep oleh psikolog */
              <div className="p-4 rounded-xl bg-purple-50/50 border border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-purple-700">
                      Psikolog Pemeriksa
                    </span>
                    {!isBiroContext && slaStatus === "OVERDUE" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                        <AlertTriangle className="w-3 h-3" />
                        Terlambat ({Math.abs(remainingHours)}j)
                      </span>
                    )}
                  </div>

                  <p className="font-semibold text-gray-900 text-sm">
                    {namaPsikolog || "Psikolog Empathika"}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {isBiroContext
                      ? "Sedang dalam proses review dan penyusunan laporan resmi psikotes"
                      : `Ditugaskan pada ${keepDateFormatted || "—"}${deadlineFormatted ? ` • Batas review: ${deadlineFormatted}` : ""}`}
                  </p>
                </div>

                {!isBiroContext && (
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={waAssignPsikologUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs hover:shadow-xs transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer"
                      title="Kirim pesan WhatsApp pemberitahuan penugasan review ke psikolog"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Kirim WA</span>
                    </a>
                    {onReleaseTicket && (
                      <button
                        type="button"
                        onClick={() => setShowReleaseConfirm(true)}
                        disabled={isReleasing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold shadow-2xs hover:shadow-xs transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-60"
                        title="Batalkan penugasan psikolog ini agar dapat ditugaskan ke psikolog lain"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Batalkan Penugasan</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Menunggu Penugasan Admin */
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-100 space-y-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-amber-700 block">
                    {isBiroContext ? "Status Review" : "Menunggu Penugasan Psikolog"}
                  </span>
                  <p className="font-semibold text-gray-900 text-sm">
                    {isBiroContext ? "Sedang Dalam Antrean Penugasan" : "Pilih Psikolog Pemeriksa"}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {isBiroContext
                      ? "Tes selesai dikerjakan • Menunggu penugasan psikolog klinis oleh Admin Empathika"
                      : `Selesai tes ${keepDateFormatted || peserta.tanggal} • Tugaskan ke psikolog sesuai spesialisasi tes agar muncul di dashboard psikolog.`}
                  </p>
                </div>

                {!isBiroContext && onAssignPsikolog && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 min-w-0">
                    <select
                      value={selectedPsikologId}
                      onChange={(e) => setSelectedPsikologId(e.target.value)}
                      disabled={isAssigning}
                      className="w-full sm:flex-1 min-w-0 truncate px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#EAB308]/40 focus:border-[#EAB308]"
                    >
                      <option value="">
                        {psikologList.length === 0
                          ? "-- Belum ada psikolog aktif --"
                          : "-- Pilih Psikolog --"}
                      </option>
                      {psikologList.map((psi) => {
                        const spec = [psi.spesialisasi, psi.kategori].filter(Boolean).join(" · ");
                        const statusTag = psi.status && psi.status !== "ACTIVE" ? " [Nonaktif]" : "";
                        return (
                          <option key={psi.id} value={psi.id}>
                            {psi.nama_gelar}{spec ? ` (${spec})` : ""}{statusTag}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      onClick={handleAssign}
                      disabled={!selectedPsikologId || isAssigning}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 text-xs font-bold shadow-2xs transition active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                      {isAssigning ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Menugaskan...</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Tugaskan Psikolog</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )
          ) : isCompleted && isNeedReview && hasDigitalResult ? (
            /* Sudah Selesai (Hanya untuk Asesmen Klinis yang Ditelaah Psikolog) */
            <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 block">
                  Laporan Resmi Diterbitkan
                </span>
                <p className="font-semibold text-gray-900 text-sm">
                  Direview oleh: <span className="text-emerald-950 font-bold">{namaPsikolog || "Psikolog Empathika"}</span>
                </p>
                <p className="text-[11px] text-gray-500">
                  Selesai review {peserta.hasil?.tanggal_review ? new Date(peserta.hasil.tanggal_review).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : keepDateFormatted || peserta.tanggal} • Dokumen resmi terbit
                </p>
              </div>
            </div>
          ) : null}

          {/* ───────────────────────────────────────────────────────────── */}
          <div className="space-y-4">
            {/* Kolom 2: Detail Transaksi & Pemesan */}
            <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/40 space-y-3">
              <div className="flex items-center gap-1.5 pb-2 border-b border-gray-100">
                <ShoppingBag className="w-3.5 h-3.5 text-[#561269]" />
                <span className="font-bold text-[11px] uppercase tracking-wider text-gray-600">
                  Informasi Peserta
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">Paket Tes</span>
                  <span className="font-semibold text-gray-900 text-right break-words max-w-[200px]">
                    {peserta.paket}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">Nama Peserta</span>
                  <span className="font-medium text-gray-900 text-right">
                    {namaPembeli}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">No WhatsApp</span>
                  <span className="font-medium text-emerald-700 font-mono text-right">
                    {formatToIndonesianPhone(noHpPembeli)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">Nominal</span>
                  <span className="font-semibold text-gray-900 text-right">
                    {(peserta as any).transaksi?.total !== undefined
                      ? `Rp ${Number((peserta as any).transaksi.total).toLocaleString("id-ID")}`
                      : "—"}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">Metode Pembayaran</span>
                  <span className="font-medium text-gray-800 text-right">
                    {(() => {
                      const m = (peserta as any).transaksi?.metode_pembayaran;
                      if (m === "TRANSFER_BANK") return "Transfer Bank";
                      if (m === "E_WALLET") return "E-Wallet";
                      return m || "—";
                    })()}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">Jadwal Tes</span>
                  <span className="font-medium text-gray-800 text-right">
                    {peserta.tanggal}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">Psikolog yang Mereview</span>
                  <span className="font-medium text-gray-800 text-right">
                    {peserta.psikolog?.nama_gelar || peserta.psikolog?.nama || "—"}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-400">Asal Biro</span>
                  <span className="font-semibold text-gray-800 text-right break-words max-w-[200px]">
                    {peserta.namaBiro || (peserta as any).nama_biro || "Empathika (Pusat)"}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2 pt-1 border-t border-gray-100">
                  <span className="text-gray-400">Catatan</span>
                  <span className="italic text-gray-700 text-right max-w-[220px] break-words">
                    {(peserta as any).catatan || "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ───────────────────────────────────────────────────────────── */}
          {/* STATUS PENGERJAAN TES (SELESAI)                              */}
          {/* ───────────────────────────────────────────────────────────── */}
          {!isBiroContext && (
            <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-gray-900">Status Pengerjaan Tes</p>
                <p className="text-[11px] text-gray-500 mt-0.5">Tandai apakah tes sedang direview psikolog atau sudah selesai.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(() => {
                  const resolvedStatus =
                    externalCurrentStatus ??
                    (externalIsSelesai
                      ? "SELESAI"
                      : peserta.status === "Selesai" ||
                        peserta.status_pengerjaan === "SELESAI" ||
                        Boolean(peserta.hasil)
                      ? "SELESAI"
                      : peserta.status === "Menunggu Review" ||
                        peserta.status_pengerjaan === "MENUNGGU_REVIEW"
                      ? "MENUNGGU_REVIEW"
                      : "BELUM_MULAI");
                  const isReview = resolvedStatus === "MENUNGGU_REVIEW";
                  const isDone = resolvedStatus === "SELESAI";
                  return (
                    <>
                      <label className={`inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded-lg border transition ${isReview ? "bg-purple-50 border-purple-300" : "bg-white border-gray-200 hover:border-purple-300"}`}>
                        <input
                          type="checkbox"
                          checked={isReview}
                          onChange={() => onSetStatus?.(isReview ? "BELUM_MULAI" : "MENUNGGU_REVIEW")}
                          className="w-4 h-4 rounded border-gray-300 text-[#561269] focus:ring-[#561269] cursor-pointer"
                        />
                        <span className={`text-xs font-bold ${isReview ? "text-[#561269]" : "text-gray-800"}`}>Sedang Direview</span>
                      </label>
                      <label className={`inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded-lg border transition ${isDone ? "bg-emerald-50 border-emerald-300" : "bg-white border-gray-200 hover:border-emerald-300"}`}>
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => {
                            if (onSetStatus) {
                              onSetStatus(isDone ? "BELUM_MULAI" : "SELESAI");
                            } else {
                              onToggleSelesai?.();
                            }
                          }}
                          className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span className={`text-xs font-bold ${isDone ? "text-emerald-700" : "text-gray-800"}`}>Selesai</span>
                      </label>
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* C. AKSI LAPORAN RESMI & DOKUMEN (KHUSUS ADMIN UTAMA)          */}
          {/* ───────────────────────────────────────────────────────────── */}
          {!isBiroContext && (
          <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-semibold text-gray-900 text-xs">
                Dokumen Laporan Hasil Psikotes
              </p>
              <p className="text-[11px] text-gray-500">
                {isCompleted
                  ? !hasDigitalResult
                    ? "Tes telah selesai. Laporan hasil psikotes siap dikirimkan ke nomor WhatsApp peserta."
                    : isBiroContext
                    ? "Laporan resmi hasil asesmen sudah diterbitkan oleh psikolog."
                    : isDass
                    ? "Laporan hasil tes DASS siap diunduh atau dikirimkan ke nomor WhatsApp peserta."
                    : "Laporan resmi PDF sudah diverifikasi dan siap diunduh atau dikirimkan ke peserta."
                  : isMenungguReview
                  ? isBiroContext
                    ? "Laporan sedang dalam proses review oleh psikolog."
                    : "Laporan PDF akan otomatis aktif setelah psikolog menuntaskan review."
                  : "Dokumen akan tersedia secara otomatis setelah peserta menyelesaikan tes."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isCompleted ? (
                <>
                  {!isBiroContext && hasDigitalResult && (
                    <button
                      type="button"
                      onClick={handleDownloadClick}
                      disabled={isDownloading}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 text-xs font-bold shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-60"
                    >
                      {isDownloading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Membuat PDF...
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          Download PDF
                        </>
                      )}
                    </button>
                  )}

                  {/* Tombol Kirim WA Hasil */}
                  {isAnak ? (
                    waResultUrlOrangTua && (
                      <a
                        href={waResultUrlOrangTua}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs hover:shadow-xs transition active:scale-95"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Kirim ke Orang Tua
                      </a>
                    )
                  ) : (
                    waResultUrlPeserta && (
                      <a
                        href={waResultUrlPeserta}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs hover:shadow-xs transition active:scale-95"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Kirim Laporan Hasil PDF (WA)
                      </a>
                    )
                  )}
                </>
              ) : isMenungguReview ? (
                /* Menunggu Review (Hanya Admin Utama Empathika yang dapat mengingatkan psikolog) */
                !isBiroContext && namaPsikolog ? (
                  <a
                    href={waPsikologUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Ingatkan Psikolog (WA)
                  </a>
                ) : null
              ) : (
                /* Belum Mulai Tes */
                waReminderUrlPembeli && (
                  <a
                    href={waReminderUrlPembeli}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Kirim Laporan Hasil PDF (WA)
                  </a>
                )
              )}
            </div>
          </div>
          )}

          {/* Konfirmasi Status Pengiriman WhatsApp (Hanya Admin Pusat, disembunyikan di Admin Biro) */}
          {!isBiroContext && isCompleted && hasDigitalResult && (
            <div
              className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                peserta.is_wa_sent || peserta.wa_sent_at
                  ? "bg-emerald-50/70 border-emerald-200/90"
                  : "bg-gray-50/70 border-gray-200/90"
              }`}
            >
              <label className="flex items-start sm:items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(peserta.is_wa_sent || peserta.wa_sent_at)}
                  onChange={() =>
                    onToggleWaStatus &&
                    onToggleWaStatus(String(peserta.id), Boolean(peserta.is_wa_sent || peserta.wa_sent_at))
                  }
                  className="w-4 h-4 mt-0.5 sm:mt-0 rounded text-emerald-600 focus:ring-emerald-500 border-gray-300 cursor-pointer shrink-0"
                />
                <div>
                  <span className="text-xs font-bold text-gray-900 block">
                    Konfirmasi Pengiriman Laporan via WhatsApp
                  </span>
                  <span className="text-[11px] text-gray-500 block mt-0.5">
                    {peserta.is_wa_sent || peserta.wa_sent_at
                      ? `Laporan hasil telah dikonfirmasi terkirim ke klien (${new Date(
                          peserta.wa_sent_at || Date.now()
                        ).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })} WIB)`
                      : "Centang kotak ini jika Anda sudah mengirimkan chat hasil asesmen / link PDF ke nomor WhatsApp klien."}
                  </span>
                </div>
              </label>
            </div>
          )}

          {/* Alert Error jika download gagal */}
          {pdfError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {pdfError}
              </span>
              <button
                type="button"
                onClick={() => setPdfError(null)}
                className="text-rose-500 hover:text-rose-800 font-bold ml-2"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* 3. FOOTER MODAL: Bersih, Cuma Tombol Tutup                        */}
        {/* ================================================================= */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end bg-gray-50/50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition active:scale-95 cursor-pointer shadow-2xs"
          >
            Tutup
          </button>
        </div>
      </div>

      {/* Modal Konfirmasi Kembalikan ke Antrean */}
      {showReleaseConfirm && (
        <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-gray-100 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">
                Batalkan Penugasan Psikolog?
              </h3>
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                Penugasan asesmen untuk <strong className="text-gray-800">{peserta.peserta?.nama_lengkap || peserta.nama}</strong> akan dicabut dari <strong className="text-gray-800">{namaPsikolog || "Psikolog Pemeriksa"}</strong> agar Anda dapat menugaskannya kembali ke psikolog lain. Draf review sementara akan dibersihkan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowReleaseConfirm(false)}
                disabled={isReleasing}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRelease}
                disabled={isReleasing}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition shadow-sm cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                {isReleasing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>Ya, Batalkan Penugasan</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
