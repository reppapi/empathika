/** Komponen tab Rekapan & Analitik Psikotes Gratis pada dashboard admin (Pusat & Tenant). */
"use client";

import { useState, useEffect, useCallback, Fragment } from "react";
import { Download, RefreshCw, ChevronDown, ChevronRight } from "lucide-react";
import { psikotesService, type RekapGratisApiResponse } from "@/services/psikotes.service";

export interface TabPsikotesGratisProps {
  isBiroContext?: boolean;
}

type DatePreset = "today" | "7d" | "month" | "6m" | "custom";

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPresetRange(preset: Exclude<DatePreset, "custom">): { start: string; end: string } {
  const now = new Date();
  const end = formatLocalIsoDate(now);

  if (preset === "today") {
    return { start: end, end };
  }
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { start: formatLocalIsoDate(start), end };
  }
  if (preset === "6m") {
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    return { start: formatLocalIsoDate(start), end };
  }
  // default: bulan ini
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return { start: formatLocalIsoDate(start), end };
}

function formatReadableDate(dateStr: string): string {
  if (!dateStr) return "-";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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

  const handleExportCsv = () => {
    if (!data) return;

    const rows: string[] = [];
    rows.push("REKAPAN PSIKOTES GRATIS EMPATHIKA");
    rows.push(`Periode,${csvEscape(data.period.start_date)} s/d ${csvEscape(data.period.end_date)}`);
    rows.push(`Total Peserta,${data.summary.total_peserta}`);
    rows.push(`Periode Sebelumnya,${data.summary.previous_total}`);
    rows.push(
      `Pertumbuhan,${data.summary.growth_percent !== null ? `${data.summary.growth_percent}%` : "-"}`
    );
    rows.push(
      `Paket Terpopuler,${csvEscape(
        data.summary.paket_terpopuler
          ? `${data.summary.paket_terpopuler.judul} (${data.summary.paket_terpopuler.total})`
          : "-"
      )}`
    );
    rows.push("");

    rows.push("REKAPAN PER PAKET PSIKOTES");
    rows.push("No,Nama Paket,Jumlah Peserta,Persentase (%),Kategori Hasil Terbanyak");
    data.per_paket.forEach((p, idx) => {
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

    if (!isBiroContext && data.per_tenant.length > 0) {
      rows.push("");
      rows.push("REKAPAN PER TENANT");
      rows.push("No,Tenant,Jumlah Peserta,Persentase (%)");
      data.per_tenant.forEach((t, idx) => {
        rows.push([idx + 1, csvEscape(t.nama), t.total, t.percentage].join(","));
      });
    }

    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `rekap-psikotes-gratis-${data.period.start_date}_${data.period.end_date}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const trendItems = data?.trend || [];
  const maxTrend = Math.max(1, ...trendItems.map((t) => t.total));

  return (
    <div className="flex flex-col gap-6">
      {/* ── 1. Header & Filter Kontrol ── */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-2xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#561269] tracking-tight">
              Rekapan & Analitik Psikotes Gratis
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isBiroContext
                ? "Ringkasan agregat pengerjaan tes skrining gratis pada portal tenant Anda."
                : "Ringkasan agregat pengerjaan tes skrining gratis dari Empathika Pusat dan seluruh Mitra Biro."}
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
          {/* Preset Rentang Tanggal */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "today", label: "Hari Ini" },
                { id: "7d", label: "7 Hari Terakhir" },
                { id: "month", label: "Bulan Ini" },
                { id: "6m", label: "6 Bulan Terakhir" },
                { id: "custom", label: "Custom" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePresetChange(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  preset === opt.id
                    ? "bg-[#561269] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200/80 hover:text-gray-900"
                }`}
              >
                {opt.label}
              </button>
            ))}

            {preset === "custom" && (
              <div className="flex items-center gap-2 ml-1 mt-1 sm:mt-0">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs text-gray-700 focus:outline-none focus:border-[#561269]"
                />
                <span className="text-xs text-gray-400">s/d</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs text-gray-700 focus:outline-none focus:border-[#561269]"
                />
              </div>
            )}
          </div>

          {/* Filter Tenant (Khusus Admin Utama) */}
          {!isBiroContext && (
            <div className="flex items-center gap-2">
              <label htmlFor="filter-tenant-gratis" className="text-xs font-medium text-gray-500 shrink-0">
                Tenant:
              </label>
              <select
                id="filter-tenant-gratis"
                value={selectedTenant}
                onChange={(e) => setSelectedTenant(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 focus:outline-none focus:border-[#561269] cursor-pointer"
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

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-2xl px-4 py-3">
          {errorMessage}
        </div>
      )}

      {/* ── 2. Kartu Ringkasan (KPI Cards) ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs flex flex-col justify-between">
          <p className="text-xs font-semibold text-gray-500">Total Pengerjaan Tes Gratis</p>
          <div className="mt-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-[#561269] tabular-nums">
              {isLoading ? "—" : data?.summary.total_peserta ?? 0}
            </span>
            <p className="text-xs text-gray-500 mt-0.5">
              kali dikerjakan pada periode terpilih
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs flex flex-col justify-between">
          <p className="text-xs font-semibold text-gray-500">Paket Tes Terpopuler</p>
          <div className="mt-2">
            <p className="text-base sm:text-lg font-bold text-gray-900 line-clamp-1">
              {isLoading ? "—" : data?.summary.paket_terpopuler?.judul || "Belum ada data"}
            </p>
            <p className="text-xs text-gray-500 mt-0.5 tabular-nums">
              {isLoading
                ? ""
                : data?.summary.paket_terpopuler
                  ? `${data.summary.paket_terpopuler.total} kali dikerjakan`
                  : "Tidak ada pengerjaan pada periode ini"}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs flex flex-col justify-between">
          <p className="text-xs font-semibold text-gray-500">Periode Rekapan</p>
          <div className="mt-2">
            <p className="text-sm sm:text-base font-bold text-gray-900">
              {formatReadableDate(data?.period.start_date || startDate)} –{" "}
              {formatReadableDate(data?.period.end_date || endDate)}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              Mengikuti kebijakan retensi data 6 bulanan aktif
            </p>
          </div>
        </div>
      </div>

      {/* ── 3. Grafik Tren Pengerjaan ── */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Tren Pengerjaan Tes Gratis</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Distribusi jumlah pengerjaan tes gratis sepanjang periode terpilih.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="h-44 rounded-xl bg-gray-50 animate-pulse" />
        ) : trendItems.length === 0 || trendItems.every((t) => t.total === 0) ? (
          <div className="h-36 flex items-center justify-center text-xs text-gray-400 bg-gray-50/70 rounded-xl">
            Belum ada pengerjaan psikotes gratis pada rentang tanggal ini.
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div
              className="flex items-end gap-1.5 sm:gap-2 h-44 pt-6"
              style={{ minWidth: trendItems.length > 16 ? `${trendItems.length * 36}px` : "100%" }}
            >
              {trendItems.map((item) => {
                const heightPct = item.total > 0 ? Math.max(8, Math.round((item.total / maxTrend) * 100)) : 2;
                return (
                  <div
                    key={item.key}
                    className="group flex-1 flex flex-col items-center justify-end h-full min-w-[24px]"
                  >
                    <span className="text-[10px] font-semibold text-gray-600 mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                      {item.total}
                    </span>
                    <div
                      title={`${item.label}: ${item.total} pengerjaan`}
                      className={`w-full max-w-[32px] rounded-t-md transition-all ${
                        item.total > 0
                          ? "bg-[#561269]/85 group-hover:bg-[#561269]"
                          : "bg-gray-100"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[10px] text-gray-400 mt-1.5 whitespace-nowrap truncate max-w-[44px]">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── 4. Tabel Per Paket & Breakdown Tenant ── */}
      <div className={`grid grid-cols-1 ${!isBiroContext ? "lg:grid-cols-3" : ""} gap-6`}>
        {/* Tabel Per Paket + Distribusi Kategori Hasil */}
        <div className={`bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs ${!isBiroContext ? "lg:col-span-2" : ""}`}>
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">Rekapan per Paket Psikotes</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Klik baris paket untuk melihat distribusi kategori hasil (agregat anonim).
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
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    <th className="py-2.5 pr-3">Paket Psikotes</th>
                    <th className="py-2.5 px-3 text-right">Peserta</th>
                    <th className="py-2.5 px-3 w-40">Proporsi</th>
                    <th className="py-2.5 pl-3">Kategori Terbanyak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                  {data.per_paket.map((item) => {
                    const isExpanded = expandedPaketId === item.id_paket;
                    return (
                      <Fragment key={item.id_paket}>
                        <tr
                          onClick={() =>
                            setExpandedPaketId(isExpanded ? null : item.id_paket)
                          }
                          className="hover:bg-gray-50/80 transition-colors cursor-pointer"
                        >
                          <td className="py-3 pr-3 font-semibold text-gray-900">
                            <div className="flex items-center gap-2">
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                              )}
                              <span>{item.judul}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-[#561269] tabular-nums">
                            {item.total}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#561269] rounded-full"
                                  style={{ width: `${item.percentage}%` }}
                                />
                              </div>
                              <span className="text-xs text-gray-500 tabular-nums w-11 text-right">
                                {item.percentage}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3 pl-3 text-xs text-gray-600">
                            {item.top_kategori || "-"}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr key={`${item.id_paket}-dist`} className="bg-gray-50/60">
                            <td colSpan={4} className="px-6 py-3">
                              <p className="text-[11px] font-semibold text-gray-500 mb-2">
                                Distribusi Kategori Hasil — {item.judul}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                {item.distribusi_hasil.map((dist) => (
                                  <div key={dist.label} className="flex items-center justify-between text-xs gap-3">
                                    <span className="text-gray-700 truncate">{dist.label}</span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="font-semibold text-gray-900 tabular-nums">
                                        {dist.total}
                                      </span>
                                      <span className="text-gray-400 tabular-nums w-11 text-right">
                                        ({dist.percentage}%)
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Breakdown Per Tenant (Khusus Admin Utama) */}
        {!isBiroContext && (
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-gray-900">Rekapan per Tenant</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Perbandingan pengerjaan dari Pusat dan seluruh Mitra Biro pada periode ini.
              </p>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-10 rounded-xl bg-gray-50 animate-pulse" />
                ))}
              </div>
            ) : !data || data.per_tenant.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-400">
                Belum ada data tenant.
              </div>
            ) : (
              <div className="space-y-3.5">
                {data.per_tenant.map((t) => (
                  <div key={t.id_biro || "PUSAT"} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-800 truncate pr-2">{t.nama}</span>
                      <span className="font-bold text-[#561269] tabular-nums shrink-0">
                        {t.total}{" "}
                        <span className="font-normal text-gray-400">({t.percentage}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#EAB308] rounded-full"
                        style={{ width: `${t.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
