/** Tab tabel data peserta psikotes berbayar beserta filter paket, pencarian, dan aksi detail. */
import React, { useState, useMemo } from "react";
import {
  AdminDataTable,
  AdminTableContainer,
  AdminSearchInput,
  AdminStatusBadge,
  ColumnDef,
} from "@/components/shared/AdminDataTable";
import { ActionButtonDetail } from "@/components/shared/TableActionButtons";
import {
  Filter,
  MessageCircle,
  Calendar,
  Clock,
  CheckCircle2,
  RefreshCw,
  Plus,
  X,
  Loader2,
} from "lucide-react";
import { psikotesService } from "@/services/psikotes.service";
import { formatToIndonesianPhone } from "@/components/shared/checkout/FormDataPeserta";
import { isReviewRequiredPaket } from "../../utils/adminPsikotesHelpers";
import type { AdminPsikotesPeserta } from "../../types/adminPsikotes";

export interface TabPesertaPsikotesProps {
  pesertaList: AdminPsikotesPeserta[];
  searchQuery: string;
  onSearchChange: (val: string) => void;
  selectedPaket?: string;
  onSelectPaketChange?: (val: string) => void;
  paketOptions?: string[];
  isLoading: boolean;
  onSelectPeserta: (peserta: AdminPsikotesPeserta) => void;
  onToggleWaStatus?: (bookingId: string, currentSent?: boolean) => void;
  onRefresh?: () => void;
  isBiroContext?: boolean;
  paidPaketList?: Array<{ id: string; judul: string; harga: number }>;
}

export default function TabPesertaPsikotes({
  pesertaList,
  searchQuery,
  onSearchChange,
  selectedPaket: externalSelectedPaket,
  onSelectPaketChange: externalOnSelectPaketChange,
  paketOptions = [],
  isLoading,
  onSelectPeserta,
  onToggleWaStatus,
  onRefresh,
  isBiroContext = false,
  paidPaketList = [],
}: TabPesertaPsikotesProps) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formPaketId, setFormPaketId] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formNoHp, setFormNoHp] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formUsia, setFormUsia] = useState("");
  const [formGender, setFormGender] = useState("Laki-laki");
  const [formHarga, setFormHarga] = useState("");
  const [formMetode, setFormMetode] = useState("Transfer Bank");

  const handleOpenAddModal = () => {
    const firstPaket = paidPaketList[0];
    setFormPaketId(firstPaket?.id || "");
    setFormHarga(firstPaket ? String(firstPaket.harga) : "");
    setFormNama("");
    setFormNoHp("");
    setFormEmail("");
    setFormUsia("");
    setFormGender("Laki-laki");
    setFormMetode("Transfer Bank");
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPaketId || !formNama.trim() || !formNoHp.trim()) {
      setFormError("Paket, Nama Lengkap, dan Nomor WhatsApp wajib diisi.");
      return;
    }
    setIsSubmitting(true);
    setFormError(null);
    try {
      await psikotesService.createBooking({
        id_paket: formPaketId,
        metode_pembayaran: formMetode,
        status_pembayaran: "PAID",
        harga: Number(formHarga) || 0,
        nama: formNama.trim(),
        no_telepon: formNoHp.trim(),
        email: formEmail.trim() || undefined,
        klien: {
          nama: formNama.trim(),
          no_telepon: formNoHp.trim(),
          email: formEmail.trim() || undefined,
          usia: formUsia ? Number(formUsia) : undefined,
          jenis_kelamin: formGender,
        },
      });
      setIsAddModalOpen(false);
      onRefresh?.();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || "Gagal menyimpan data peserta.");
    } finally {
      setIsSubmitting(false);
    }
  };
  // Local state jika prop eksternal tidak dipass
  const [localSelectedPaket, setLocalSelectedPaket] = useState<string>("ALL");
  const selectedPaket = externalSelectedPaket !== undefined ? externalSelectedPaket : localSelectedPaket;
  const handlePaketChange = externalOnSelectPaketChange || setLocalSelectedPaket;

  // State filter rentang tanggal
  const [selectedTimeRange, setSelectedTimeRange] = useState<"ALL" | "TODAY" | "7DAYS" | "30DAYS">("ALL");

  // State Quick Pill Filter Status / Urgensi SLA
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "MENUNGGU_TINJAU" | "SEDANG_DITINJAU" | "SELESAI"
  >("ALL");

  // Filter awal: Peserta berbayar yang disaring berdasarkan Paket dan Rentang Tanggal
  const scopedPesertaList = useMemo(() => {
    return pesertaList.filter((peserta) => {
      const isBerbayar = peserta.jenisAkses === "Berbayar" && peserta.nama !== "Tamu Anonim";
      if (!isBerbayar) return false;

      // Proteksi portal Admin Biro: Hanya tampilkan klien milik biro (bukan Empathika Pusat)
      if (isBiroContext && (!peserta.is_biro || peserta.namaBiro === "Empathika (Pusat)")) {
        return false;
      }

      // Filter berdasarkan paket psikotes
      if (selectedPaket && selectedPaket !== "ALL") {
        const pNama = (peserta.paket || "").toLowerCase().trim();
        const target = selectedPaket.toLowerCase().trim();
        if (!pNama.includes(target) && !target.includes(pNama)) {
          return false;
        }
      }

      // Filter berdasarkan rentang tanggal
      if (selectedTimeRange !== "ALL") {
        const dateVal = peserta.rawTanggal || peserta.tanggal;
        const parsedTime = new Date(dateVal).getTime();
        if (!isNaN(parsedTime)) {
          const now = Date.now();
          const diffDays = (now - parsedTime) / (1000 * 60 * 60 * 24);
          if (selectedTimeRange === "TODAY") {
            const pDate = new Date(dateVal);
            const nowDate = new Date();
            const isSameDay =
              pDate.getDate() === nowDate.getDate() &&
              pDate.getMonth() === nowDate.getMonth() &&
              pDate.getFullYear() === nowDate.getFullYear();
            if (!isSameDay) return false;
          } else if (selectedTimeRange === "7DAYS") {
            if (diffDays > 7.5 || diffDays < -0.5) return false;
          } else if (selectedTimeRange === "30DAYS") {
            if (diffDays > 30.5 || diffDays < -0.5) return false;
          }
        }
      }

      return true;
    });
  }, [pesertaList, selectedPaket, selectedTimeRange]);

  // Deteksi apakah paket yang sedang aktif difilter memerlukan review psikolog
  const isSelectedPaketNeedReview = useMemo(() => {
    if (!selectedPaket || selectedPaket === "ALL") {
      // Jika "ALL", hanya tampilkan bar review jika memang ada tiket yang butuh review klinis
      return scopedPesertaList.some((p) =>
        isReviewRequiredPaket(p.paket, p.perlu_review_psikolog)
      );
    }
    const lower = selectedPaket.toLowerCase();
    const match = scopedPesertaList.find(
      (p) => (p.paket || "").toLowerCase().includes(lower) || lower.includes((p.paket || "").toLowerCase())
    );
    if (match) {
      return isReviewRequiredPaket(match.paket, match.perlu_review_psikolog);
    }
    return isReviewRequiredPaket(selectedPaket, false);
  }, [selectedPaket, scopedPesertaList]);

  // Reset status filter ke ALL jika paket yang dipilih tidak memerlukan review klinis
  React.useEffect(() => {
    if (!isSelectedPaketNeedReview && statusFilter !== "ALL") {
      setStatusFilter("ALL");
    }
  }, [isSelectedPaketNeedReview, statusFilter]);

  // Derivasi paketOptions jika tidak dipass dari parent (khusus paket berbayar)
  const derivedPaketOptions =
    paketOptions.length > 0
      ? paketOptions
      : Array.from(
          new Set(
            pesertaList
              .filter((p) => p.jenisAkses === "Berbayar")
              .map((p) => p.paket)
              .filter(Boolean)
          )
        );

  // Filter akhir: Menerapkan Filter Tab Status & Pencarian Nama/Paket/NoHp
  const filteredPeserta = useMemo(() => {
    return scopedPesertaList.filter((peserta) => {
      const isSelesaiStatus =
        peserta.status === "Selesai" ||
        peserta.status_pengerjaan === "SELESAI" ||
        Boolean(peserta.hasil);

      if (statusFilter === "SELESAI" && !isSelesaiStatus) {
        return false;
      }

      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        peserta.nama.toLowerCase().includes(q) ||
        (peserta.paket || "").toLowerCase().includes(q) ||
        (peserta.noHp || "").includes(q)
      );
    });
  }, [scopedPesertaList, statusFilter, searchQuery]);

  const columns: ColumnDef<AdminPsikotesPeserta>[] = [
    {
      key: "no",
      header: "No",
      align: "center",
      width: "60px",
      render: (_peserta: AdminPsikotesPeserta, index: number) => (
        <span className="text-xs font-bold text-gray-500 tabular-nums">
          {index + 1}
        </span>
      ),
    },
    {
      key: "peserta",
      header: "Nama Peserta",
      render: (peserta: AdminPsikotesPeserta) => {
        const hasPeserta = Boolean(peserta.peserta && peserta.peserta.nama_lengkap);
        const displayName = hasPeserta
          ? peserta.peserta?.nama_lengkap
          : peserta.nama || "Belum Mengisi Identitas";

        const rawPhone = peserta.noHp || peserta.noHpPemesan || "";
        const cleanDigits = rawPhone ? rawPhone.replace(/\D/g, "") : "";
        const waPhone = cleanDigits
          ? cleanDigits.startsWith("0")
            ? `62${cleanDigits.slice(1)}`
            : cleanDigits.startsWith("62")
            ? cleanDigits
            : `62${cleanDigits}`
          : "";
        const formattedPhone =
          rawPhone && rawPhone !== "—"
            ? formatToIndonesianPhone(rawPhone)
            : null;

        return (
          <div className="flex flex-col">
            <span className="font-extrabold text-gray-900 leading-tight">
              {displayName}
            </span>
            {formattedPhone && waPhone ? (
              <a
                href={`https://wa.me/${waPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-gray-500 hover:text-emerald-700 font-mono mt-0.5 hover:underline transition-colors w-fit"
                title="Buka WhatsApp"
              >
                {formattedPhone}
              </a>
            ) : (
              <span className="text-xs text-gray-400 italic mt-0.5">—</span>
            )}
          </div>
        );
      },
    },
    {
      key: "paket",
      header: "Paket Tes",
      render: (peserta: AdminPsikotesPeserta) => (
        <span className="font-semibold text-gray-800">{peserta.paket}</span>
      ),
    },
    {
      key: "tanggal",
      header: "Waktu Pengerjaan",
      render: (peserta: AdminPsikotesPeserta) => {
        const rawDate = peserta.rawTanggal || peserta.tanggal;
        const dateObj = new Date(rawDate);
        const isValidDate = !isNaN(dateObj.getTime());
        const dateFormatted = isValidDate
          ? dateObj.toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : peserta.tanggal;
        const timeFormatted = isValidDate
          ? `${dateObj.toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
            })} WIB`
          : "";

        const isSelesai =
          peserta.status === "Selesai" ||
          peserta.status === "SELESAI";

        return (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-gray-700 text-xs sm:text-sm">
              <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span>{dateFormatted}</span>
              {timeFormatted && (
                <span className="text-[10px] text-gray-400">
                  {timeFormatted}
                </span>
              )}
            </div>

            {isSelesai ? (
              <span className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>Selesai</span>
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "aksi",
      header: "Aksi",
      align: "center",
      render: (peserta: AdminPsikotesPeserta) => {
        return (
          <div className="flex items-center justify-center">
            <ActionButtonDetail
              onClick={() => onSelectPeserta(peserta)}
              title="Lihat Detail Peserta"
            />
          </div>
        );
      },
    },
  ];

  return (
    <AdminTableContainer>

      {/* 3. Kontrol Filter Dropdown & Pencarian */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 flex-wrap">
          {/* Dropdown Filter per Paket Psikotes */}
          <div className="relative w-full sm:w-56">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
              <Filter className="w-3.5 h-3.5 text-gray-400" />
            </div>
            <select
              value={selectedPaket}
              onChange={(e) => handlePaketChange(e.target.value)}
              className="w-full appearance-none pl-9 pr-8 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 hover:border-gray-300 focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] transition shadow-2xs cursor-pointer truncate"
            >
              <option value="ALL">Semua Paket Psikotes Berbayar</option>
              {derivedPaketOptions.map((pkt) => (
                <option key={pkt} value={pkt}>
                  {pkt}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>

          {/* Filter Rentang Tanggal */}
          <div className="relative w-full sm:w-44">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
            </div>
            <select
              value={selectedTimeRange}
              onChange={(e) => setSelectedTimeRange(e.target.value as any)}
              className="w-full appearance-none pl-9 pr-8 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 hover:border-gray-300 focus:outline-none focus:ring-1 focus:ring-[#561269] focus:border-[#561269] transition shadow-2xs cursor-pointer truncate"
            >
              <option value="ALL">Semua Waktu</option>
              <option value="TODAY">Hari Ini</option>
              <option value="7DAYS">7 Hari Terakhir</option>
              <option value="30DAYS">30 Hari Terakhir</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full lg:w-auto">
          {/* Kolom Pencarian Nama / No. WA */}
          <div className="w-full sm:w-64">
            <AdminSearchInput
              placeholder="Cari nama atau No. WA..."
              value={searchQuery}
              onChange={onSearchChange}
              className="!w-full lg:!w-full"
            />
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Perbarui Data"
              aria-label="Perbarui Data"
              className="p-2.5 rounded-full border border-gray-200 bg-white text-gray-600 hover:text-[#561269] hover:bg-purple-50 hover:border-purple-200 shadow-2xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-[#561269]" : ""}`} />
            </button>
          )}
          {!isBiroContext && paidPaketList.length > 0 && (
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Peserta</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Filter Tabs Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 flex-wrap">
        {isSelectedPaketNeedReview && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-gray-100/80 rounded-2xl w-fit">
            {/* 1. Semua */}
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === "ALL"
                  ? "bg-[#EAB308] text-gray-950 shadow-sm"
                  : "text-gray-700 hover:bg-gray-200/70"
              }`}
            >
              Semua
            </button>

            {/* 4. Selesai */}
            <button
              type="button"
              onClick={() => setStatusFilter("SELESAI")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === "SELESAI"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-gray-700 hover:bg-gray-200/70"
              }`}
            >
              Selesai
            </button>
          </div>
        )}
      </div>

      <AdminDataTable
        columns={columns}
        data={filteredPeserta}
        keyExtractor={(item) => String(item.id)}
        emptyMessage={
          isLoading
            ? "Memuat data peserta..."
            : "Belum ada peserta psikotes berbayar yang terdaftar."
        }
      />

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-100 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-bold text-gray-900 mb-1">
              Tambah Peserta &amp; Transaksi Manual
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Catat peserta psikotes berbayar yang melakukan pembayaran manual agar tercatat di daftar peserta &amp; total pendapatan.
            </p>

            {formError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitManual} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Paket Psikotes Berbayar *
                </label>
                <select
                  value={formPaketId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setFormPaketId(id);
                    const found = paidPaketList.find((p) => p.id === id);
                    if (found) setFormHarga(String(found.harga));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  required
                >
                  {paidPaketList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.judul} (Rp {p.harga.toLocaleString("id-ID")})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                    placeholder="Nama peserta"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nomor WhatsApp / HP *
                  </label>
                  <input
                    type="text"
                    value={formNoHp}
                    onChange={(e) => setFormNoHp(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Usia
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={formUsia}
                    onChange={(e) => setFormUsia(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nominal Pembayaran (Rp) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formHarga}
                    onChange={(e) => setFormHarga(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Metode Pembayaran
                  </label>
                  <select
                    value={formMetode}
                    onChange={(e) => setFormMetode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  >
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="Tunai / Cash">Tunai / Cash</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Peserta</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminTableContainer>
  );
}
