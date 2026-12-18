/** Komponen grafik, helper tanggal, dan helper CSV bersama untuk analitik psikotes gratis & premium. */
"use client";

import { useState } from "react";

export type DatePreset = "today" | "7d" | "month" | "6m" | "custom";

export const DONUT_COLORS = [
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

export function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getPresetRange(preset: Exclude<DatePreset, "custom">): { start: string; end: string } {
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

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return "-";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function csvEscape(value: string | number | null | undefined): string {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function splitPaketTitleAndCode(title: string): { main: string; code: string | null } {
  const match = title.match(/^(.*?)\s*(\([^()]+\))\s*$/);
  if (!match) return { main: title, code: null };
  return { main: match[1].trim(), code: match[2] };
}

export function formatRupiah(nominal: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);
}

export interface GraceArchiveInfo {
  periodKey: string;
  periodLabel: string;
  purgeDateLabel: string;
  startDate: string;
  endDate: string;
  startMs: number;
  endMs: number;
}

/** Menghitung info masa tenggang 3 hari (1–3 Jan & 1–3 Jul WIB). Mode preview_grace=1 mensimulasikan masa tenggang. */
export function getGraceArchiveInfo(previewMode: boolean = false): GraceArchiveInfo | null {
  const wibMs = Date.now() + 7 * 60 * 60 * 1000;
  const wib = new Date(wibMs);
  const year = wib.getUTCFullYear();
  const month = wib.getUTCMonth() + 1;
  const day = wib.getUTCDate();

  if (previewMode || (month === 1 && day <= 3)) {
    const targetYear = previewMode && month >= 7 ? year + 1 : year;
    return {
      periodKey: `${targetYear - 1}-S2`,
      periodLabel: `Juli – Desember ${targetYear - 1}`,
      purgeDateLabel: `4 Januari ${targetYear}`,
      startDate: `${targetYear - 1}-07-01`,
      endDate: `${targetYear - 1}-12-31`,
      startMs: new Date(`${targetYear - 1}-07-01T00:00:00.000+07:00`).getTime(),
      endMs: new Date(`${targetYear}-01-01T00:00:00.000+07:00`).getTime(),
    };
  }

  if (month === 7 && day <= 3) {
    return {
      periodKey: `${year}-S1`,
      periodLabel: `Januari – Juni ${year}`,
      purgeDateLabel: `4 Juli ${year}`,
      startDate: `${year}-01-01`,
      endDate: `${year}-06-30`,
      startMs: new Date(`${year}-01-01T00:00:00.000+07:00`).getTime(),
      endMs: new Date(`${year}-07-01T00:00:00.000+07:00`).getTime(),
    };
  }

  return null;
}

/** Grafik Area/Line SVG responsif dengan gridline, sumbu Y, dan tooltip interaktif. */
export function TrendAreaChart({
  items,
  emptyText = "Belum ada pengerjaan pada rentang tanggal ini.",
  unitLabel = "pengerjaan",
}: {
  items: Array<{ key: string; label: string; total: number }>;
  emptyText?: string;
  unitLabel?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (items.length === 0 || items.every((t) => t.total === 0)) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-gray-400 bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
        {emptyText}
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
          <linearGradient id="trendAreaGradShared" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#561269" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#561269" stopOpacity="0.01" />
          </linearGradient>
        </defs>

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

        {areaPath && <path d={areaPath} fill="url(#trendAreaGradShared)" />}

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

      {hoveredIdx !== null && points[hoveredIdx] && (
        <div
          className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] text-white shadow-md whitespace-nowrap"
          style={{
            left: `${(points[hoveredIdx].x / width) * 100}%`,
          }}
        >
          <span className="font-semibold">{points[hoveredIdx].label}:</span>{" "}
          <span className="tabular-nums font-bold">{points[hoveredIdx].total}</span> {unitLabel}
        </div>
      )}
    </div>
  );
}

/** Donut Chart SVG interaktif untuk proporsi paket psikotes. */
export function PaketDonutChart({
  items,
  totalAll,
  centerUnit = "total tes",
}: {
  items: Array<{ judul: string; total: number; percentage: number }>;
  totalAll: number;
  centerUnit?: string;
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
            {activeSeg ? `${activeSeg.percentage}%` : centerUnit}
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

/** Horizontal Bar Chart perbandingan antar tenant (Pusat vs Mitra Biro). */
export function TenantHorizontalBarChart({
  items,
}: {
  items: Array<{ id_biro: string | null; nama: string; total: number; percentage: number }>;
}) {
  if (items.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-gray-400">
        Belum ada data tenant.
      </div>
    );
  }

  const maxTenantTotal = Math.max(1, ...items.map((t) => t.total));

  return (
    <div className="space-y-3">
      {items.map((t) => {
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
}

