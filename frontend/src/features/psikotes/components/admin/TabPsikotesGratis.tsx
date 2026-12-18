/** Komponen tab Rekapan & Analitik Psikotes Gratis pada dashboard admin (Pusat & Tenant). */
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Users,
  Award,
  Calendar,
} from "lucide-react";
import { psikotesService, type RekapGratisApiResponse } from "@/services/psikotes.service";

export interface TabPsikotesGratisProps {
  isBiroContext?: boolean;
}

type DatePreset = "today" | "7d" | "month" | "6m" | "custom";

const DONUT_COLORS = [
  "#561269", // Empathika Deep Purple
  "#8B5CF6", // Soft Violet
  "#EAB308", // Empathika Gold
  "#0D9488", // Muted Teal
  "#6366F1", // Indigo
  "#D97706", // Warm Amber
  "#64748B", // Slate
  "#9333EA", // Royal Purple
  "#0284C7", // Steel Blue
  "#475569", // Charcoal Slate
];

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
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Grafik Area/Line SVG responsif dengan gridline, sumbu Y, dan tooltip interaktif. */
function TrendAreaChart({
  items,
}: {
  items: Array<{ key: string; label: string; total: number }>;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (items.length === 0 || items.every((t) => t.total === 0)) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-gray-400 bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
        Belum ada pengerjaan psikotes gratis pada rentang tanggal ini.
      </div>
    );
  }

  const width = 680;
  const height = 248;
  const padLeft = 38;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawMax = Math.max(...items.map((i) => i.total), 1);
  const yMax = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4;
  const yTicks = [0, Math.round(yMax * 0.25), Math.round(yMax * 0.5), Math.round(yMax * 0.75), yMax];

  const points = items.map((item, idx) => {
    const x =
      items.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (items.length - 1)) * plotW;
    const y = padTop + plotH - (item.total / yMax) * plotH;
    return { x, y, ...item };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length === 1
      ? ""
      : `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const xLabelStep = Math.max(1, Math.ceil(items.length / 7));

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-64 overflow-visible">
        <defs>
          <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#561269" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#561269" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Gridlines & Y-Axis Ticks */}
        {yTicks.map((tick) => {
          const y = padTop + plotH - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E5E7EB"
                strokeDasharray={tick === 0 ? undefined : "3 3"}
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-gray-400 text-[10px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        {areaPath && <path d={areaPath} fill="url(#trendAreaGrad)" />}

        {/* Main Line */}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#561269"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* X-Axis Labels */}
        {points.map((pt, idx) => {
          const showLabel =
            idx === 0 || idx === points.length - 1 || idx % xLabelStep === 0;
          if (!showLabel) return null;
          return (
            <text
              key={`lbl-${pt.key}`}
              x={pt.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-gray-400 text-[10px]"
            >
              {pt.label}
            </text>
          );
        })}

        {/* Hover Vertical Guide & Points */}
        {hoveredIdx !== null && points[hoveredIdx] && (
          <line
            x1={points[hoveredIdx].x}
            y1={padTop}
            x2={points[hoveredIdx].x}
            y2={padTop + plotH}
            stroke="#561269"
            strokeOpacity="0.25"
            strokeDasharray="3 3"
          />
        )}

        {points.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={pt.key}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? "5" : pt.total > 0 || points.length <= 12 ? "3" : "0"}
                fill={isHovered ? "#EAB308" : "#561269"}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      {hoveredIdx !== null && points[hoveredIdx] && (
        <div
          className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] text-white shadow-md whitespace-nowrap"
          style={{
            left: `${(points[hoveredIdx].x / width) * 100}%`,
          }}
        >
          <span className="font-semibold">{points[hoveredIdx].label}:</span>{" "}
          <span className="tabular-nums font-bold">{points[hoveredIdx].total}</span> pengerjaan
        </div>
      )}
    </div>
  );
}

/** Memisahkan nama tes & kode instrumen dalam kurung agar kode tetap terbaca utuh. */
function splitPaketTitleAndCode(title: string): { main: string; code: string | null } {
  const match = title.match(/^(.*?)\s*(\([^()]+\))\s*$/);
  if (!match) return { main: title, code: null };
  return { main: match[1].trim(), code: match[2] };
}

/** Donut Chart SVG interaktif untuk proporsi paket psikotes gratis. */
function PaketDonutChart({
  items,
  totalAll,
}: {
  items: RekapGratisApiResponse["per_paket"];
  totalAll: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (items.length === 0 || totalAll === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-gray-400 bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
        Belum ada data distribusi paket.
      </div>
    );
  }

  const segments = items.map((item, idx) => ({
    label: item.judul,
    ...splitPaketTitleAndCode(item.judul),
    total: item.total,
    percentage: item.percentage,
    color: DONUT_COLORS[idx % DONUT_COLORS.length],
  }));

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const gapSize = segments.length > 1 ? 2.5 : 0;
  let accumulated = 0;
  const activeSeg = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="flex flex-col items-center justify-between gap-4">
      <div className="relative w-40 h-40 flex items-center justify-center">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#F3F4F6"
            strokeWidth="16"
          />
          {segments.map((seg, idx) => {
            const rawLength = (seg.total / totalAll) * circumference;
            const dashLength = Math.max(0, rawLength - gapSize);
            const dashOffset = -(accumulated + gapSize / 2);
            accumulated += rawLength;
            const isHovered = hoveredIdx === idx;
            const isDimmed = hoveredIdx !== null && !isHovered;

            return (
              <circle
                key={seg.label}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? "19" : "16"}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-200 cursor-pointer"
                style={{ opacity: isDimmed ? 0.35 : 1 }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <span className="text-xl font-extrabold text-gray-900 tabular-nums">
            {activeSeg ? activeSeg.total : totalAll}
          </span>
          <span className="text-[10px] font-medium text-gray-400 leading-tight mt-0.5">
            {activeSeg ? `${activeSeg.percentage}%` : "total tes"}
          </span>
        </div>
      </div>

      <div className="w-full grid grid-cols-2 gap-x-3 gap-y-1.5">
        {segments.map((seg, idx) => {
          const isHovered = hoveredIdx === idx;
          const shortLabel = seg.code ? seg.code.replace(/^\(|\)$/g, "") : seg.main;
          return (
            <div
              key={seg.label}
              title={seg.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex items-center justify-between text-xs gap-1.5 px-2 py-1.5 rounded-lg transition-colors cursor-pointer ${
                isHovered ? "bg-gray-100/90" : "hover:bg-gray-50"
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-semibold text-gray-800 truncate">{shortLabel}</span>
              </div>
              <span className="text-[11px] font-semibold text-gray-900 tabular-nums shrink-0">
                {seg.total}{" "}
                <span className="font-normal text-gray-400">({seg.percentage}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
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
                : "Ringkasan agregat pengerjaan tes skrining gratis dari Empathika Pusat dan Mitra Biro."}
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

        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pt-3 border-t border-gray-100">
          {/* Preset Rentang Tanggal (Segmented Control) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-gray-100/90 rounded-xl border border-gray-200/70">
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    preset === opt.id
                      ? "bg-white text-[#561269] shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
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

          {/* Filter Tenant (Khusus Admin Utama) */}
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
            <TrendAreaChart items={trendItems} />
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

      {/* ── 4. Rincian Per Paket & Rekapan Per Tenant (Full-Width Stacked, Zero Dead Space) ── */}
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
                  Perbandingan pengerjaan dari Empathika Pusat dan seluruh Mitra Biro.
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-gray-500 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#561269]" />
                  Pusat
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#EAB308]" />
                  Mitra Biro
                </span>
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-9 rounded-xl bg-gray-50 animate-pulse" />
                ))}
              </div>
            ) : !data || data.per_tenant.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-400">
                Belum ada data tenant.
              </div>
            ) : (() => {
              const maxTenantTotal = Math.max(1, ...data.per_tenant.map((t) => t.total));
              return (
                <div className="space-y-3">
                  {data.per_tenant.map((t) => {
                    const isPusat = t.id_biro === null;
                    const barWidthPct = t.total > 0 ? Math.max(4, Math.round((t.total / maxTenantTotal) * 100)) : 0;
                    return (
                      <div
                        key={t.id_biro || "PUSAT"}
                        className="group grid grid-cols-12 items-center gap-3 py-1"
                      >
                        <div className="col-span-5 sm:col-span-4 md:col-span-3 flex items-center justify-between gap-2 min-w-0">
                          <span
                            className={`text-xs truncate ${
                              t.total > 0 ? "font-semibold text-gray-800" : "font-medium text-gray-400"
                            }`}
                            title={t.nama}
                          >
                            {t.nama}
                          </span>
                        </div>

                        <div className="col-span-5 sm:col-span-6 md:col-span-7 relative h-7 bg-gray-50 overflow-hidden flex items-center">
                          {/* Subtle vertical guide lines */}
                          <div className="pointer-events-none absolute inset-0 grid grid-cols-4">
                            <div className="border-r border-dashed border-gray-200/70" />
                            <div className="border-r border-dashed border-gray-200/70" />
                            <div className="border-r border-dashed border-gray-200/70" />
                            <div />
                          </div>
                          {barWidthPct > 0 && (
                            <div
                              className={`relative z-10 h-full transition-all duration-300 ${
                                isPusat
                                  ? "bg-[#561269] group-hover:bg-[#430d52]"
                                  : "bg-[#EAB308] group-hover:bg-[#d9a206]"
                              }`}
                              style={{ width: `${barWidthPct}%` }}
                            />
                          )}
                        </div>

                        <div className="col-span-2 text-right text-xs tabular-nums whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              t.total > 0 ? "text-gray-900" : "text-gray-400"
                            }`}
                          >
                            {t.total}
                          </span>
                          <span className="ml-1 text-[11px] text-gray-400">
                            ({t.percentage}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
