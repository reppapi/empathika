/** Komponen tab Rekapan & Analitik Psikotes Gratis pada dashboard admin (Pusat & Tenant). */
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Users,
  Award,
  Calendar,
  AlertTriangle,
  X,
} from "lucide-react";
import { psikotesService, type RekapGratisApiResponse } from "@/services/psikotes.service";
import {
  type DatePreset,
  getPresetRange,
  formatReadableDate,
  csvEscape,
  splitPaketTitleAndCode,
  getGraceArchiveInfo,
  TrendAreaChart,
  PaketDonutChart,
  TenantHorizontalBarChart,
} from "./PsikotesRekapShared";

export interface TabPsikotesGratisProps {
  isBiroContext?: boolean;
}

export default function TabPsikotesGratis({ isBiroContext = false }: TabPsikotesGratisProps) {
  const initialRange = getPresetRange("month");
  const [preset, setPreset] = useState<DatePreset>("month");
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [selectedTenant, setSelectedTenant] = useState<string>("ALL");

  const [data, setData] = useState<RekapGratisApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedPaketId, setExpandedPaketId] = useState<string | null>(null);
  const [isDownloadingArchive, setIsDownloadingArchive] = useState<boolean>(false);

  const isPreviewGrace =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("preview_grace") === "1";

  const graceArchiveInfo = useMemo(
    () => getGraceArchiveInfo(isPreviewGrace),
    [isPreviewGrace]
  );

  const [archiveBannerDismissed, setArchiveBannerDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined" || !graceArchiveInfo || isPreviewGrace) return false;
    return (
      localStorage.getItem(
        `empathika_psikotes_gratis_archive_exported_${graceArchiveInfo.periodKey}`
      ) === "1"
    );
  });

  const fetchRekap = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await psikotesService.getRekapGratis({
        start_date: startDate,
        end_date: endDate,
        ...(isBiroContext ? {} : { id_biro: selectedTenant }),
      });
      if (res?.success && res.data) {
        setData(res.data);
      } else {
        setErrorMessage("Gagal memuat data rekapan psikotes gratis.");
      }
    } catch (err: any) {
      console.error("Gagal mengambil rekap psikotes gratis:", err);
      setErrorMessage(
        err?.response?.data?.message || err?.message || "Gagal memuat data rekapan psikotes gratis."
      );
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate, selectedTenant, isBiroContext]);

  useEffect(() => {
    fetchRekap();
  }, [fetchRekap]);

  const handlePresetChange = (nextPreset: DatePreset) => {
    setPreset(nextPreset);
    if (nextPreset !== "custom") {
      const range = getPresetRange(nextPreset);
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  const buildAndDownloadCsv = (targetData: RekapGratisApiResponse, filename: string) => {
    const rows: string[] = [];
    rows.push("REKAPAN PSIKOTES GRATIS EMPATHIKA");
    rows.push(`Periode,${csvEscape(targetData.period.start_date)} s/d ${csvEscape(targetData.period.end_date)}`);
    rows.push(`Total Peserta,${targetData.summary.total_peserta}`);
    rows.push(
      `Paket Terpopuler,${csvEscape(
        targetData.summary.paket_terpopuler
          ? `${targetData.summary.paket_terpopuler.judul} (${targetData.summary.paket_terpopuler.total})`
          : "-"
      )}`
    );
    rows.push("");

    rows.push("REKAPAN PER PAKET PSIKOTES");
    rows.push("No,Nama Paket,Jumlah Peserta,Persentase (%),Kategori Hasil Terbanyak");
    targetData.per_paket.forEach((p, idx) => {
      rows.push(
        [
          idx + 1,
          csvEscape(p.judul),
          p.total,
          p.percentage,
          csvEscape(p.top_kategori || "-"),
        ].join(",")
      );
    });

    if (!isBiroContext && targetData.per_tenant.length > 0) {
      rows.push("");
      rows.push("REKAPAN PER TENANT");
      rows.push("No,Tenant,Jumlah Peserta,Persentase (%)");
      targetData.per_tenant.forEach((t, idx) => {
        rows.push([idx + 1, csvEscape(t.nama), t.total, t.percentage].join(","));
      });
    }

    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    if (!data) return;
    buildAndDownloadCsv(
      data,
      `rekap-psikotes-gratis-${data.period.start_date}_${data.period.end_date}.csv`
    );
  };

  const handleDownloadGraceArchive = async () => {
    if (!graceArchiveInfo) return;
    setIsDownloadingArchive(true);
    try {
      const res = await psikotesService.getRekapGratis({
        start_date: graceArchiveInfo.startDate,
        end_date: graceArchiveInfo.endDate,
        ...(isBiroContext ? {} : { id_biro: "ALL" }),
      });
      if (res?.success && res.data) {
        buildAndDownloadCsv(
          res.data,
          `arsip-psikotes-gratis-${graceArchiveInfo.periodKey}.csv`
        );
      }
      if (typeof window !== "undefined" && !isPreviewGrace) {
        localStorage.setItem(
          `empathika_psikotes_gratis_archive_exported_${graceArchiveInfo.periodKey}`,
          "1"
        );
      }
      setArchiveBannerDismissed(true);
    } catch (err) {
      console.error("Gagal mengunduh arsip psikotes gratis:", err);
    } finally {
      setIsDownloadingArchive(false);
    }
  };

  const trendItems = data?.trend || [];

  return (
    <div className="flex flex-col gap-5">
      {/* ── 1. Header & Filter Kontrol ── */}
      <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight">
              Analitik Psikotes Gratis
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isBiroContext
                ? "Ringkasan agregat pengerjaan tes skrining gratis pada portal tenant Anda."
                : "Ringkasan agregat pengerjaan tes skrining gratis dari Empathika Pusat dan Mitra Tenant."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchRekap}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isLoading || !data}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#561269] text-white text-xs font-semibold hover:bg-[#430d52] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-3 border-t border-gray-100">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="filter-periode-gratis" className="text-xs font-medium text-gray-500 shrink-0">
                Periode:
              </label>
              <select
                id="filter-periode-gratis"
                value={preset}
                onChange={(e) => handlePresetChange(e.target.value as DatePreset)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 focus:outline-none focus:border-[#561269] cursor-pointer"
              >
                <option value="today">Hari Ini</option>
                <option value="7d">7 Hari Terakhir</option>
                <option value="month">Bulan Ini</option>
                <option value="6m">6 Bulan Terakhir</option>
                <option value="custom">Custom</option>
              </select>
            </div>

            {preset === "custom" && (
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-gray-50 border border-gray-200 rounded-xl">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs font-medium text-gray-700 focus:outline-none py-0.5 cursor-pointer"
                />
                <span className="text-xs text-gray-400">–</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs font-medium text-gray-700 focus:outline-none py-0.5 cursor-pointer"
                />
              </div>
            )}
          </div>

          {!isBiroContext && (
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="filter-tenant-gratis" className="text-xs font-medium text-gray-500 shrink-0">
                Tenant:
              </label>
              <select
                id="filter-tenant-gratis"
                value={selectedTenant}
                onChange={(e) => setSelectedTenant(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 focus:outline-none focus:border-[#561269] cursor-pointer"
              >
                <option value="ALL">Semua Tenant</option>
                <option value="PUSAT">Empathika (Pusat)</option>
                {(data?.tenants_options || []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nama}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {graceArchiveInfo && !archiveBannerDismissed && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-xs font-medium">
              Data pengerjaan psikotes gratis periode{" "}
              <span className="font-bold">{graceArchiveInfo.periodLabel}</span> akan dihapus
              otomatis mulai{" "}
              <span className="font-bold">{graceArchiveInfo.purgeDateLabel}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isDownloadingArchive}
              onClick={handleDownloadGraceArchive}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold transition shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloadingArchive ? "Mengunduh..." : "Download CSV Arsip"}</span>
            </button>
            <button
              type="button"
              onClick={() => setArchiveBannerDismissed(true)}
              aria-label="Tutup pengingat"
              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-2xl px-4 py-3">
          {errorMessage}
        </div>
      )}

      {/* ── 2. Kartu Ringkasan (KPI Cards) ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-gray-500">Total Pengerjaan</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 tabular-nums mt-2">
              {isLoading ? "—" : data?.summary.total_peserta ?? 0}
            </p>
            <p className="text-xs text-gray-400 mt-1">kali dikerjakan pada periode ini</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#561269] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-500">Paket Terpopuler</p>
            <p className="text-base sm:text-lg font-extrabold text-gray-900 truncate mt-2">
              {isLoading ? "—" : data?.summary.paket_terpopuler?.judul || "Belum ada data"}
            </p>
            <p className="text-xs text-gray-400 mt-1 tabular-nums">
              {isLoading
                ? ""
                : data?.summary.paket_terpopuler
                  ? `${data.summary.paket_terpopuler.total} kali dikerjakan`
                  : "Belum ada pengerjaan"}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-gray-500">Periode Rekapan</p>
            <p className="text-sm sm:text-base font-extrabold text-gray-900 mt-2">
              {formatReadableDate(data?.period.start_date || startDate)} –{" "}
              {formatReadableDate(data?.period.end_date || endDate)}
            </p>
            <p className="text-xs text-gray-400 mt-1">Rentang tanggal yang ditampilkan</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ── 3. Grafik Tren (Area Chart) & Proporsi Paket (Donut Chart) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">Tren Pengerjaan Tes Gratis</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Aktivitas pengerjaan harian atau bulanan sepanjang periode terpilih.
            </p>
          </div>
          {isLoading ? (
            <div className="h-64 rounded-xl bg-gray-50 animate-pulse" />
          ) : (
            <TrendAreaChart
              items={trendItems}
              emptyText="Belum ada pengerjaan psikotes gratis pada rentang tanggal ini."
            />
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">Proporsi per Paket</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Perbandingan minat peserta antar paket tes.
            </p>
          </div>
          {isLoading ? (
            <div className="h-56 rounded-xl bg-gray-50 animate-pulse" />
          ) : (
            <PaketDonutChart
              items={data?.per_paket || []}
              totalAll={data?.summary.total_peserta || 0}
            />
          )}
        </div>
      </div>

      {/* ── 4. Rincian Per Paket & Rekapan Per Tenant ── */}
      <div className="flex flex-col gap-5">
        <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">Rincian per Paket Psikotes</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Klik baris paket untuk melihat distribusi kategori hasil secara anonim.
            </p>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-11 rounded-xl bg-gray-50 animate-pulse" />
              ))}
            </div>
          ) : !data || data.per_paket.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400">
              Belum ada data pengerjaan paket tes gratis pada periode ini.
            </div>
          ) : (
            <div
              className={`divide-y divide-gray-100 ${
                data.per_paket.length > 7 ? "max-h-[390px] overflow-y-auto pr-1" : ""
              }`}
            >
              {data.per_paket.map((item) => {
                const isExpanded = expandedPaketId === item.id_paket;
                const { main, code } = splitPaketTitleAndCode(item.judul);
                return (
                  <div key={item.id_paket} className="py-1">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPaketId(isExpanded ? null : item.id_paket)
                      }
                      className={`w-full flex items-center justify-between gap-4 px-3 py-3 rounded-xl text-left transition-colors cursor-pointer ${
                        isExpanded ? "bg-purple-50/50" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-[#561269] shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <span className="text-xs sm:text-sm font-semibold text-gray-900">
                            {main}
                          </span>
                          {code && (
                            <span className="ml-1.5 text-xs font-medium text-gray-400">
                              {code}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-baseline gap-1 shrink-0">
                        <span className="text-sm font-extrabold text-[#561269] tabular-nums">
                          {item.total}
                        </span>
                        <span className="text-[11px] font-medium text-gray-400">
                          kali
                        </span>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="mt-1 mb-2 ml-7 mr-2 rounded-xl bg-gray-50/80 border border-gray-100 px-4 py-3 space-y-2">
                        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                          Rincian Hasil Tes
                        </p>
                        <div className="divide-y divide-gray-200/60">
                          {item.distribusi_hasil.map((dist) => (
                            <div
                              key={dist.label}
                              className="flex items-center justify-between gap-4 py-2 text-xs"
                            >
                              <span className="text-gray-700 leading-relaxed">
                                {dist.label}
                              </span>
                              <span className="font-bold text-gray-900 tabular-nums shrink-0">
                                {dist.total}{" "}
                                <span className="font-normal text-gray-400">kali</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Breakdown Per Tenant (Khusus Admin Utama) */}
        {!isBiroContext && (
          <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Rekapan per Tenant</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Perbandingan pengerjaan dari Empathika Pusat dan seluruh Mitra Tenant.
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-gray-500 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#561269]" />
                  Pusat
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#EAB308]" />
                  Mitra Tenant
                </span>
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-9 rounded-xl bg-gray-50 animate-pulse" />
                ))}
              </div>
            ) : !data ? (
              <div className="py-10 text-center text-xs text-gray-400">
                Belum ada data tenant.
              </div>
            ) : (
              <TenantHorizontalBarChart items={data.per_tenant} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
