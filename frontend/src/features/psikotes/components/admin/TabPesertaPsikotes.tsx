/** Tab tabel data peserta psikotes berbayar beserta filter paket, pencarian, dan aksi detail. */
import React, { useState, useMemo } from "react";
import {
  AdminDataTable,
  AdminTableContainer,
  AdminSearchInput,
  AdminStatusBadge,
  ColumnDef,
} from "@/components/shared/AdminDataTable";
import { ActionButtonDetail, ActionButtonEdit, ActionButtonDelete } from "@/components/shared/TableActionButtons";
import { AdminDeleteModal } from "@/components/shared/AdminDeleteModal";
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
  User,
  Phone,
  Package,
  CreditCard,
  Download,
  AlertTriangle,
} from "lucide-react";
import { psikotesService } from "@/services/psikotes.service";
import { biroAdminService } from "@/services/biro.service";
import DatePickerMiniCalendar from "@/components/shared/DatePickerMiniCalendar";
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
  psikologOptions?: Array<{ id: string; nama_gelar: string }>;
  selesaiOverrides?: Record<string, boolean>;
  statusOverrides?: Record<string, "BELUM_MULAI" | "MENUNGGU_REVIEW" | "SELESAI">;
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
  psikologOptions = [],
  selesaiOverrides: externalSelesaiOverrides,
  statusOverrides: externalStatusOverrides,
}: TabPesertaPsikotesProps) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingPeserta, setEditingPeserta] = useState<AdminPsikotesPeserta | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formPaketId, setFormPaketId] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formNoHp, setFormNoHp] = useState("");
  const [formHarga, setFormHarga] = useState("");
  const [formMetode, setFormMetode] = useState("Transfer Bank");
  const [formJadwal, setFormJadwal] = useState("");
  const [formTglTransaksi, setFormTglTransaksi] = useState("");
  const [formJam, setFormJam] = useState("09:00");
  const [formPsikologId, setFormPsikologId] = useState("");
  const [formAsalBiro, setFormAsalBiro] = useState("");
  const [formCatatan, setFormCatatan] = useState("");
  const [selesaiOverrides, setSelesaiOverrides] = useState<Record<string, boolean>>({});
  const [biroOptions, setBiroOptions] = useState<Array<{ id: string; nama: string }>>([]);

  React.useEffect(() => {
    if (isBiroContext) return;
    biroAdminService
      .getList()
      .then((res: any) => {
        const raw = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setBiroOptions(
          raw.map((b: any) => ({
            id: String(b.biro?.id || b.id_biro || b.id),
            nama: b.biro?.nama_biro || b.nama_biro || b.nama || "Tenant",
          }))
        );
      })
      .catch(() => {});
  }, [isBiroContext]);

  const [deletingPeserta, setDeletingPeserta] = useState<AdminPsikotesPeserta | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deletingPeserta) return;
    setIsDeleting(true);
    try {
      await psikotesService.deleteBooking(String(deletingPeserta.id));
      setDeletingPeserta(null);
      onRefresh?.();
    } catch (err) {
      console.error("Gagal menghapus peserta:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingPeserta(null);
    setFormPaketId("");
    setFormHarga("");
    setFormNama("");
    setFormNoHp("");
    setFormMetode("");
    const today = new Date().toISOString().slice(0, 10);
    setFormJadwal(today);
    setFormTglTransaksi(today);
    setFormJam("09:00");
    setFormPsikologId("");
    setFormAsalBiro("");
    setFormCatatan("");
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (peserta: AdminPsikotesPeserta) => {
    setEditingPeserta(peserta);
    const matchedPaket = paidPaketList.find((p) => p.judul === peserta.paket) || paidPaketList[0];
    setFormPaketId(matchedPaket?.id || "");
    const existingTotal = (peserta as any).transaksi?.total;
    setFormHarga(existingTotal !== undefined ? String(existingTotal) : matchedPaket ? String(matchedPaket.harga) : "");
    setFormNama(peserta.nama || "");
    setFormNoHp(peserta.noHp ? formatToIndonesianPhone(peserta.noHp) : "");
    setFormMetode((peserta as any).transaksi?.metode_pembayaran || "TRANSFER_BANK");
    const today = new Date().toISOString().slice(0, 10);
    setFormJadwal(
      peserta.rawTanggal
        ? new Date(peserta.rawTanggal).toISOString().slice(0, 10)
        : today
    );
    setFormTglTransaksi(
      (peserta as any).transaksi?.tanggal_bayar
        ? new Date(
            new Date((peserta as any).transaksi.tanggal_bayar).getTime() + 7 * 60 * 60 * 1000
          )
            .toISOString()
            .slice(0, 10)
        : today
    );
    setFormJam("09:00");
    setFormPsikologId(peserta.id_psikolog || peserta.psikolog?.id || "");
    const matchedBiro = biroOptions.find((b) => b.nama === (peserta.namaBiro || (peserta as any).nama_biro));
    setFormAsalBiro(matchedBiro?.id || "");
    setFormCatatan((peserta as any).catatan || "");
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formPaketId ||
      !formNama.trim() ||
      !formNoHp.trim() ||
      formHarga === "" ||
      !formMetode ||
      !formJadwal ||
      !formJam
    ) {
      setFormError("Semua field wajib (*) harus diisi.");
      return;
    }
    setIsSubmitting(true);
    setFormError(null);
    try {
      const formattedPhone = formatToIndonesianPhone(formNoHp.trim());
      if (editingPeserta) {
        await psikotesService.updateBooking(String(editingPeserta.id), {
          id_paket: formPaketId,
          metode_pembayaran: formMetode,
          harga: Number(formHarga) || 0,
          nama: formNama.trim(),
          no_telepon: formattedPhone,
          id_biro: formAsalBiro || null,
          id_psikolog: formPsikologId || null,
          catatan: formCatatan.trim() || null,
          tanggal_tes: `${formJadwal}T${formJam}:00+07:00`,
          ...(formTglTransaksi ? { tanggal_bayar: `${formTglTransaksi}T00:00:00+07:00` } : {}),
        });
      } else {
        await psikotesService.createBooking({
          id_paket: formPaketId,
          metode_pembayaran: formMetode,
          status_pembayaran: "PAID",
          harga: Number(formHarga) || 0,
          nama: formNama.trim(),
          no_telepon: formattedPhone,
          id_biro: formAsalBiro || undefined,
          ...(formPsikologId ? { id_psikolog: formPsikologId } : {}),
          ...(formCatatan.trim() ? { catatan: formCatatan.trim() } : {}),
          tanggal_tes: `${formJadwal}T${formJam}:00+07:00`,
          ...(formTglTransaksi ? { tanggal_bayar: `${formTglTransaksi}T00:00:00+07:00` } : {}),
          klien: {
            nama: formNama.trim(),
            no_telepon: formattedPhone,
          },
        });
      }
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
  const [statusTab, setStatusTab] = useState<"ALL" | "BELUM" | "SELESAI">("ALL");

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

  // Filter akhir & pengurutan:
  // 1) Belum Mulai di atas (urut jadwal tes terdekat/paling awal dulu)
  // 2) Sedang Direview di tengah (terbaru dulu)
  // 3) Selesai di bawah (terbaru dulu)
  const filteredPeserta = useMemo(() => {
    const activeOverrides = externalSelesaiOverrides ?? selesaiOverrides;
    const getIsSelesai = (peserta: AdminPsikotesPeserta) => {
      const idKey = String(peserta.id);
      if (activeOverrides[idKey] !== undefined) return activeOverrides[idKey];
      return (
        peserta.status === "Selesai" ||
        peserta.status_pengerjaan === "SELESAI" ||
        Boolean(peserta.hasil)
      );
    };

    const getIsDireview = (peserta: AdminPsikotesPeserta) => {
      if (getIsSelesai(peserta)) return false;
      const idKey = String(peserta.id);
      if (externalStatusOverrides?.[idKey] !== undefined) {
        return externalStatusOverrides[idKey] === "MENUNGGU_REVIEW";
      }
      return (
        peserta.status === "Menunggu Review" ||
        peserta.status_pengerjaan === "MENUNGGU_REVIEW"
      );
    };

    return scopedPesertaList
      .filter((peserta) => {
        const q = searchQuery.toLowerCase().trim();
        if (!q) {
          const isDone = getIsSelesai(peserta);
          if (statusTab === "SELESAI" && !isDone) return false;
          if (statusTab === "BELUM" && isDone) return false;
          return true;
        }
        return (
          peserta.nama.toLowerCase().includes(q) ||
          (peserta.paket || "").toLowerCase().includes(q) ||
          (peserta.noHp || "").toLowerCase().includes(q) ||
          (peserta.namaBiro || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const rank = (p: AdminPsikotesPeserta) =>
          getIsSelesai(p) ? 2 : getIsDireview(p) ? 1 : 0;
        const rA = rank(a);
        const rDiff = rA - rank(b);
        if (rDiff !== 0) return rDiff;

        const parseTime = (p: AdminPsikotesPeserta) => {
          const t = new Date(p.rawTanggal || p.tanggal || "").getTime();
          return Number.isFinite(t) ? t : null;
        };
        const tA = parseTime(a);
        const tB = parseTime(b);

        // Khusus status Belum Mulai (rank 0): urutkan dari jadwal tes terdekat / paling awal
        if (rA === 0) {
          const ascA = tA ?? Number.MAX_SAFE_INTEGER;
          const ascB = tB ?? Number.MAX_SAFE_INTEGER;
          return ascA - ascB;
        }

        return (tB ?? 0) - (tA ?? 0);
      });
  }, [scopedPesertaList, searchQuery, statusTab, externalSelesaiOverrides, externalStatusOverrides, selesaiOverrides]);

  const isPesertaSelesai = (peserta: AdminPsikotesPeserta) => {
    const idKey = String(peserta.id);
    const defaultSelesai =
      peserta.status === "Selesai" ||
      peserta.status === "SELESAI" ||
      peserta.status_pengerjaan === "SELESAI" ||
      Boolean(peserta.hasil);
    const activeOverrides = externalSelesaiOverrides ?? selesaiOverrides;
    return activeOverrides[idKey] !== undefined
      ? activeOverrides[idKey]
      : defaultSelesai;
  };

  const isPesertaDireview = (peserta: AdminPsikotesPeserta) => {
    if (isPesertaSelesai(peserta)) return false;
    const idKey = String(peserta.id);
    if (externalStatusOverrides?.[idKey] !== undefined) {
      return externalStatusOverrides[idKey] === "MENUNGGU_REVIEW";
    }
    return (
      peserta.status === "Menunggu Review" ||
      peserta.status_pengerjaan === "MENUNGGU_REVIEW"
    );
  };

  // Info periode arsip 6 bulanan saat masa tenggang 3 hari (1–3 Jan & 1–3 Jul WIB)
  const isPreviewGrace =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("preview_grace") === "1";

  const graceArchiveInfo = useMemo(() => {
    const wibMs = Date.now() + 7 * 60 * 60 * 1000;
    const wib = new Date(wibMs);
    const year = wib.getUTCFullYear();
    const month = wib.getUTCMonth() + 1;
    const day = wib.getUTCDate();

    if (isPreviewGrace || (month === 1 && day <= 3)) {
      const targetYear = isPreviewGrace && month >= 7 ? year + 1 : year;
      return {
        periodKey: `${targetYear - 1}-S2`,
        periodLabel: `Juli – Desember ${targetYear - 1}`,
        purgeDateLabel: `4 Januari ${targetYear}`,
        startMs: new Date(`${targetYear - 1}-07-01T00:00:00.000+07:00`).getTime(),
        endMs: new Date(`${targetYear}-01-01T00:00:00.000+07:00`).getTime(),
      };
    }

    if (month === 7 && day <= 3) {
      return {
        periodKey: `${year}-S1`,
        periodLabel: `Januari – Juni ${year}`,
        purgeDateLabel: `4 Juli ${year}`,
        startMs: new Date(`${year}-01-01T00:00:00.000+07:00`).getTime(),
        endMs: new Date(`${year}-07-01T00:00:00.000+07:00`).getTime(),
      };
    }

    return null;
  }, [isPreviewGrace]);

  const [archiveBannerDismissed, setArchiveBannerDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined" || !graceArchiveInfo || isPreviewGrace) return false;
    return localStorage.getItem(`empathika_psikotes_archive_exported_${graceArchiveInfo.periodKey}`) === "1";
  });

  // Data peserta berbayar/premium periode sebelumnya yang akan dihapus otomatis setelah masa tenggang 3 hari
  const expiringSoonPeserta = useMemo(() => {
    if (!graceArchiveInfo) return [];
    const filtered = pesertaList.filter((p) => {
      const isBerbayar = p.jenisAkses === "Berbayar" && p.nama !== "Tamu Anonim";
      if (!isBerbayar) return false;
      if (isBiroContext && (!p.is_biro || p.namaBiro === "Empathika (Pusat)")) {
        return false;
      }
      const refRaw = (p.hasil as any)?.tanggal_selesai || p.rawTanggal || p.tanggal;
      if (!refRaw) return false;
      const t = new Date(refRaw).getTime();
      if (isNaN(t)) return false;
      return t >= graceArchiveInfo.startMs && t < graceArchiveInfo.endMs;
    });
    if (isPreviewGrace && filtered.length === 0) {
      return pesertaList.filter((p) => p.jenisAkses === "Berbayar" && p.nama !== "Tamu Anonim");
    }
    return filtered;
  }, [pesertaList, isBiroContext, graceArchiveInfo, isPreviewGrace]);

  const handleExportCsv = (rows: AdminPsikotesPeserta[], filenamePrefix: string) => {
    if (!rows.length) return;
    const escapeCell = (val: unknown) => {
      let str = String(val ?? "");
      if (typeof val === "string" && /^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = [
      "No",
      "Nama Peserta",
      "No WhatsApp",
      "Paket Tes",
      "Waktu Pengerjaan",
      "Status",
      "Nominal",
      "Metode Pembayaran",
      "Psikolog",
      "Asal Tenant",
      "Catatan",
    ];
    const csvRows = rows.map((p, idx) => {
      const rawDate = p.rawTanggal || p.tanggal;
      const d = new Date(rawDate);
      const formattedTime = !isNaN(d.getTime())
        ? `${d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })} ${d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB`
        : p.tanggal || "-";
      const statusLabel = isPesertaSelesai(p)
        ? "Selesai"
        : isPesertaDireview(p)
        ? "Sedang Direview"
        : "Belum Selesai";
      const nama = p.peserta?.nama_lengkap || p.nama || "-";
      const phone = p.noHp || p.noHpPemesan || "-";
      const rawP = p as any;
      const nominal = rawP.transaksi?.total ?? rawP.harga ?? "";
      const metode = rawP.transaksi?.metode_pembayaran || "-";
      const psikolog = p.psikolog?.nama_gelar || p.psikolog?.nama || "-";
      const biro = p.namaBiro || "Empathika (Pusat)";
      const catatan = rawP.catatan || "-";
      return [
        idx + 1,
        nama,
        phone,
        p.paket || "-",
        formattedTime,
        statusLabel,
        nominal,
        metode,
        psikolog,
        biro,
        catatan,
      ]
        .map(escapeCell)
        .join(",");
    });
    const csvContent = "\uFEFF" + [headers.map(escapeCell).join(","), ...csvRows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const todayStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute("download", `${filenamePrefix}-${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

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

        const isSelesai = isPesertaSelesai(peserta);
        const isDireview = isPesertaDireview(peserta);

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
              <span className="text-[10px] text-gray-500 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 shrink-0 text-gray-400" />
                <span>Selesai</span>
              </span>
            ) : isDireview ? (
              <span className="text-[10px] text-[#561269] font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span>Sedang Direview</span>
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
        const isSelesai = isPesertaSelesai(peserta);
        return (
          <div className="flex items-center justify-center gap-1.5">
            <ActionButtonDetail
              onClick={() => onSelectPeserta(peserta)}
              title="Lihat Detail Peserta"
            />
            {!isBiroContext && paidPaketList.length > 0 && (
              <ActionButtonEdit
                onClick={() => handleOpenEditModal(peserta)}
                title="Edit Peserta"
              />
            )}
            {!isBiroContext && !isSelesai && (
              <ActionButtonDelete
                onClick={() => setDeletingPeserta(peserta)}
                title="Hapus Peserta"
              />
            )}
          </div>
        );
      },
    },
  ];

  return (
    <AdminTableContainer>

      {/* 3. Kontrol Filter Dropdown & Pencarian */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 mb-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 min-w-0">
          {/* Dropdown Filter per Paket Psikotes */}
          <div className="relative w-full sm:w-48">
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
          <div className="relative w-full sm:w-38">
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

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full xl:w-auto shrink-0">
          {/* Kolom Pencarian Nama / No. WA */}
          <div className="w-full sm:flex-1 xl:w-52 xl:flex-none">
            <AdminSearchInput
              placeholder="Cari nama atau No. WA..."
              value={searchQuery}
              onChange={onSearchChange}
              className="!w-full lg:!w-full"
            />
          </div>
          <button
            type="button"
            onClick={() => handleExportCsv(filteredPeserta, "peserta-psikotes")}
            disabled={filteredPeserta.length === 0}
            title="Export data peserta sesuai filter aktif ke CSV"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 hover:text-[#561269] hover:bg-purple-50 hover:border-purple-200 text-xs font-bold shadow-2xs transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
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
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-gray-100/80 rounded-2xl w-fit mb-4">
        <button
          type="button"
          onClick={() => setStatusTab("ALL")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            statusTab === "ALL"
              ? "bg-[#EAB308] text-gray-950 shadow-sm"
              : "text-gray-700 hover:bg-gray-200/70"
          }`}
        >
          Semua
        </button>
        <button
          type="button"
          onClick={() => setStatusTab("BELUM")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            statusTab === "BELUM"
              ? "bg-[#EAB308] text-gray-950 shadow-sm"
              : "text-gray-700 hover:bg-gray-200/70"
          }`}
        >
          Belum Selesai
        </button>
        <button
          type="button"
          onClick={() => setStatusTab("SELESAI")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            statusTab === "SELESAI"
              ? "bg-gray-600 text-white shadow-sm"
              : "text-gray-700 hover:bg-gray-200/70"
          }`}
        >
          Selesai
        </button>
      </div>

      {graceArchiveInfo && !archiveBannerDismissed && expiringSoonPeserta.length > 0 && (
        <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-xs font-medium">
              Ada <span className="font-bold">{expiringSoonPeserta.length}</span> data peserta periode <span className="font-bold">{graceArchiveInfo.periodLabel}</span> yang akan dihapus otomatis mulai <span className="font-bold">{graceArchiveInfo.purgeDateLabel}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleExportCsv(expiringSoonPeserta, `arsip-peserta-psikotes-${graceArchiveInfo.periodKey}`);
                if (typeof window !== "undefined") {
                  localStorage.setItem(`empathika_psikotes_archive_exported_${graceArchiveInfo.periodKey}`, "1");
                }
                setArchiveBannerDismissed(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV Arsip</span>
            </button>
            <button
              type="button"
              onClick={() => setArchiveBannerDismissed(true)}
              aria-label="Tutup peringatan"
              title="Tutup sementara"
              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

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
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-xl border border-gray-100 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-gray-100">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-amber-100/80 text-amber-700 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-gray-900 tracking-tight">
                    {editingPeserta ? "Edit Data Peserta Psikotes" : "Tambah Peserta Psikotes Baru"}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Catat peserta psikotes berbayar &amp; transaksi manual ke sistem.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="w-9 h-9 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 hover:bg-gray-200 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitManual} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <User className="w-3.5 h-3.5 text-[#561269]" />
                    <span>Nama Lengkap <span className="text-rose-500">*</span></span>
                  </label>
                  <input
                    type="text"
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                    placeholder="cth: Budi Santoso"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#561269]" />
                    <span>No WhatsApp <span className="text-rose-500">*</span></span>
                  </label>
                  <input
                    type="text"
                    value={formNoHp}
                    onChange={(e) => setFormNoHp(formatToIndonesianPhone(e.target.value))}
                    placeholder="+62 821-7373-9213"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                  <Package className="w-3.5 h-3.5 text-[#561269]" />
                  <span>Paket Psikotes Berbayar <span className="text-rose-500">*</span></span>
                </label>
                <select
                  value={formPaketId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setFormPaketId(id);
                    const found = paidPaketList.find((p) => p.id === id);
                    if (found) setFormHarga(String(found.harga));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  required
                >
                  <option value="">-- Pilih Paket --</option>
                  {paidPaketList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.judul} (Rp {p.harga.toLocaleString("id-ID")})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#561269]" />
                    <span>Nominal (Rp) <span className="text-rose-500">*</span></span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formHarga}
                    onChange={(e) => setFormHarga(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#561269]" />
                    <span>Metode Pembayaran <span className="text-rose-500">*</span></span>
                  </label>
                  <select
                    value={formMetode}
                    onChange={(e) => setFormMetode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  >
                    <option value="">-- Pilih Metode --</option>
                    <option value="TRANSFER_BANK">Transfer Bank</option>
                    <option value="E_WALLET">E-Wallet</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#561269]" />
                  <span>Tanggal Transaksi</span>
                </label>
                <DatePickerMiniCalendar
                  value={formTglTransaksi}
                  onChange={setFormTglTransaksi}
                  colorTheme="purple"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#561269]" />
                    <span>Tanggal Tes <span className="text-rose-500">*</span></span>
                  </label>
                  <DatePickerMiniCalendar
                    value={formJadwal}
                    onChange={setFormJadwal}
                    colorTheme="purple"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#561269]" />
                    <span>Jam Tes <span className="text-rose-500">*</span></span>
                  </label>
                  <input
                    type="time"
                    value={formJam}
                    onChange={(e) => setFormJam(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <User className="w-3.5 h-3.5 text-[#561269]" />
                    <span>Psikolog yang Mereview</span>
                  </label>
                  <select
                    value={formPsikologId}
                    onChange={(e) => setFormPsikologId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  >
                    <option value="">-- Belum Ditentukan --</option>
                    {psikologOptions.map((psi) => (
                      <option key={psi.id} value={psi.id}>
                        {psi.nama_gelar}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                    <User className="w-3.5 h-3.5 text-[#561269]" />
                    <span>Asal Tenant (Opsional)</span>
                  </label>
                  <select
                    value={formAsalBiro}
                    onChange={(e) => setFormAsalBiro(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                  >
                    <option value="">-- Pilih Tenant --</option>
                    {biroOptions.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-800 mb-1.5">
                  <span>Catatan (Opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  placeholder="Tambahkan catatan khusus jika ada..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#561269]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Peserta</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <AdminDeleteModal
        isOpen={Boolean(deletingPeserta)}
        onClose={() => setDeletingPeserta(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Data Peserta"
        description={`Apakah Anda yakin ingin menghapus data peserta "${deletingPeserta?.nama || ""}"? Data transaksi terkait juga akan dihapus dari total pendapatan.`}
        isLoading={isDeleting}
      />
    </AdminTableContainer>
  );
}
