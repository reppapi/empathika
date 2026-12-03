"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { RefreshCw } from "lucide-react";
import { psikotesService } from "@/services/psikotes.service";
import { psikologService } from "@/services/psikolog.service";
import type {
  AdminPsikotesPeserta,
  AdminPsikologOption,
  JudulPsikotesItem,
} from "@/features/psikotes/types/adminPsikotes";
import { mapApiResponseToJudul } from "@/features/psikotes/utils/adminPsikotesMapper";
import { printLaporanPsikotes } from "@/features/psikotes/utils/printLaporanPsikotes";
import TabPesertaPsikotes from "@/features/psikotes/components/admin/TabPesertaPsikotes";
import ModalDetailPeserta from "@/features/psikotes/components/admin/ModalDetailPeserta";
import { formatToIndonesianPhone } from "@/components/shared/checkout/FormDataPeserta";

export interface AdminAsesmenPesertaSectionProps {
  asesmenNames?: string[];
  onNotify?: (msg: string) => void;
}

export default function AdminAsesmenPesertaSection({
  asesmenNames = [],
  onNotify,
}: AdminAsesmenPesertaSectionProps) {
  const [searchPeserta, setSearchPeserta] = useState("");
  const [selectedPaket, setSelectedPaket] = useState("ALL");
  const [pesertaList, setPesertaList] = useState<AdminPsikotesPeserta[]>([]);
  const [judulList, setJudulList] = useState<JudulPsikotesItem[]>([]);
  const [psikologOptions, setPsikologOptions] = useState<AdminPsikologOption[]>([]);
  const [selectedPeserta, setSelectedPeserta] = useState<AdminPsikotesPeserta | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadPeserta = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await psikotesService.getPeserta({ jenis_akses: "BERBAYAR", is_asesmen_online: true });
      if (res && res.success && res.data) {
        const rawItems = Array.isArray(res.data.items) ? res.data.items : [];
        const asesmenOnly = rawItems.filter((it: any) => Boolean(it.is_asesmen_online));
        const mapped: AdminPsikotesPeserta[] = asesmenOnly.map((it: any) => ({
          id: it.id,
          nama: it.nama_peserta,
          noHp: it.no_hp ? formatToIndonesianPhone(it.no_hp) : it.no_hp,
          paket: it.nama_layanan_asesmen || it.nama_paket,
          kodeAkses: it.kode_akses || it.kodeAkses || null,
          tanggal: new Date(it.tanggal).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
          rawTanggal: it.tanggal_pengerjaan || it.tanggal,
          status: it.status as "Selesai" | "Menunggu Pengerjaan",
          status_pengerjaan: it.status_pengerjaan || null,
          perlu_review_psikolog: Boolean(it.perlu_review_psikolog),
          namaBiro: it.nama_biro || "Empathika (Pusat)",
          nama_biro: it.nama_biro || "Empathika (Pusat)",
          is_biro: Boolean(it.is_biro),
          id_psikolog: it.id_psikolog || null,
          claimed_at: it.claimed_at || null,
          wa_sent_at: it.wa_sent_at || null,
          is_wa_sent: Boolean(it.is_wa_sent || it.wa_sent_at),
          skor: it.skor,
          jenisAkses: it.jenis_akses as "Gratis" | "Berbayar",
          usia: it.usia,
          jenisKelamin: it.jenis_kelamin,
          totalSkor: it.total_skor,
          namaPemesan: it.nama_pemesan || null,
          noHpPemesan: it.no_hp_pemesan ? formatToIndonesianPhone(it.no_hp_pemesan) : null,
          isPembeliBerbeda: Boolean(it.is_pembeli_berbeda),
          hasil: it.hasil,
          peserta: it.peserta,
          psikolog: it.psikolog
            ? {
                id: it.psikolog.id,
                nama: it.psikolog.nama_gelar || it.psikolog.nama,
                nama_gelar: it.psikolog.nama_gelar || it.psikolog.nama,
                kategori: it.psikolog.kategori,
                foto: it.psikolog.foto || null,
                no_telepon: it.psikolog.no_telepon || null,
                email: it.psikolog.email || null,
              }
            : null,
        }));
        setPesertaList(mapped);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("empathika_psikotes_updated"));
        }
      }
    } catch (err) {
      console.error("Gagal memuat daftar peserta asesmen online:", err);
      setPesertaList([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPeserta();
    psikotesService
      .getList({ status: "ALL", include_draft: true })
      .then((res) => {
        if (res && res.success && Array.isArray(res.data)) {
          setJudulList(mapApiResponseToJudul(res.data));
        }
      })
      .catch(() => {});

    psikologService
      .getList({ status: "ALL" })
      .then((res: any) => {
        const raw = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        const reviewers = raw.filter((p: any) =>
          Boolean(p.is_reviewer_psikotes ?? p.isReviewerPsikotes)
        );
        setPsikologOptions(
          reviewers.map((p: any) => ({
            id: p.id,
            nama_gelar: p.nama_gelar || p.account?.nama || p.nama || "Psikolog Empathika",
            kategori: p.kategori || "",
            spesialisasi: p.spesialisasi?.nama || p.spesialisasi || "",
            foto: p.foto || null,
            no_telepon: p.account?.no_telepon || p.no_telepon || null,
            email: p.account?.email || p.email || null,
            status: p.status || "ACTIVE",
            is_reviewer_psikotes: true,
          }))
        );
      })
      .catch(() => {});
  }, [loadPeserta]);

  const paketOptions = useMemo(() => {
    const names = new Set<string>(asesmenNames.filter(Boolean));
    for (const p of pesertaList) {
      if (p.paket) names.add(p.paket);
    }
    return Array.from(names);
  }, [asesmenNames, pesertaList]);

  const handleToggleWaStatus = async (bookingId: string, currentSent?: boolean) => {
    const nextSent = !currentSent;
    setPesertaList((prev) =>
      prev.map((p) =>
        String(p.id) === String(bookingId)
          ? { ...p, is_wa_sent: nextSent, wa_sent_at: nextSent ? new Date().toISOString() : null }
          : p
      )
    );
    if (selectedPeserta && String(selectedPeserta.id) === String(bookingId)) {
      setSelectedPeserta((prev) =>
        prev
          ? { ...prev, is_wa_sent: nextSent, wa_sent_at: nextSent ? new Date().toISOString() : null }
          : null
      );
    }

    try {
      const res = await psikotesService.toggleWaStatus(bookingId, nextSent);
      if (res && res.success) {
        onNotify?.(
          nextSent
            ? "Hasil asesmen berhasil ditandai telah dikirim via WhatsApp."
            : "Tanda pengiriman WhatsApp berhasil dibatalkan."
        );
      }
    } catch (err: any) {
      setPesertaList((prev) =>
        prev.map((p) =>
          String(p.id) === String(bookingId)
            ? { ...p, is_wa_sent: currentSent, wa_sent_at: currentSent ? p.wa_sent_at : null }
            : p
        )
      );
      onNotify?.(err?.response?.data?.message || "Gagal memperbarui status WhatsApp.");
    }
  };

  const handleReleaseTicket = async (bookingId: string) => {
    try {
      const res = await psikotesService.releaseReviewTicket(bookingId);
      if (res && res.success) {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(`empathika_active_review_${bookingId}`);
        }
        setPesertaList((prev) =>
          prev.map((p) =>
            String(p.id) === String(bookingId)
              ? { ...p, id_psikolog: null, psikolog: null, claimed_at: null }
              : p
          )
        );
        setSelectedPeserta((prev) =>
          prev && String(prev.id) === String(bookingId)
            ? { ...prev, id_psikolog: null, psikolog: null, claimed_at: null }
            : prev
        );
        onNotify?.("Penugasan psikolog berhasil dibatalkan.");
      }
    } catch (err: any) {
      onNotify?.(err?.response?.data?.message || "Gagal membatalkan penugasan psikolog.");
    }
  };

  const handleAssignPsikolog = async (bookingId: string, psikologId: string) => {
    try {
      const res = await psikotesService.assignPsikolog(bookingId, psikologId);
      if (res && res.success) {
        const chosen = psikologOptions.find((ps) => String(ps.id) === String(psikologId));
        const assignedObj = chosen
          ? {
              id: chosen.id,
              nama: chosen.nama_gelar,
              nama_gelar: chosen.nama_gelar,
              kategori: chosen.kategori,
              foto: chosen.foto || null,
              no_telepon: res?.data?.psikolog?.no_telepon || chosen.no_telepon || null,
              email: res?.data?.psikolog?.email || chosen.email || null,
            }
          : null;
        const nowIso = new Date().toISOString();
        setPesertaList((prev) =>
          prev.map((p) =>
            String(p.id) === String(bookingId)
              ? { ...p, id_psikolog: psikologId, psikolog: assignedObj, claimed_at: nowIso }
              : p
          )
        );
        setSelectedPeserta((prev) =>
          prev && String(prev.id) === String(bookingId)
            ? { ...prev, id_psikolog: psikologId, psikolog: assignedObj, claimed_at: nowIso }
            : prev
        );
        onNotify?.(
          `Psikolog "${chosen?.nama_gelar || "Reviewer"}" berhasil ditugaskan untuk menelaah hasil asesmen.`
        );
      }
    } catch (err: any) {
      onNotify?.(err?.response?.data?.message || "Gagal menugaskan psikolog.");
      throw err;
    }
  };

  return (
    <div className="mt-10 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 tracking-tight">
            Daftar Peserta Asesmen Online
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Pantau peserta asesmen online berbayar, penugasan review psikolog, dan pengiriman laporan hasil.
          </p>
        </div>

        <button
          type="button"
          onClick={loadPeserta}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition shadow-2xs cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      <TabPesertaPsikotes
        pesertaList={pesertaList}
        searchQuery={searchPeserta}
        onSearchChange={setSearchPeserta}
        selectedPaket={selectedPaket}
        onSelectPaketChange={setSelectedPaket}
        paketOptions={paketOptions}
        isLoading={isLoading}
        onSelectPeserta={setSelectedPeserta}
        onToggleWaStatus={handleToggleWaStatus}
      />

      <ModalDetailPeserta
        peserta={selectedPeserta}
        judulList={judulList}
        psikologList={psikologOptions}
        onClose={() => setSelectedPeserta(null)}
        onDownloadPdf={(peserta) => printLaporanPsikotes(peserta, judulList)}
        onToggleWaStatus={handleToggleWaStatus}
        onReleaseTicket={handleReleaseTicket}
        onAssignPsikolog={handleAssignPsikolog}
      />
    </div>
  );
}
