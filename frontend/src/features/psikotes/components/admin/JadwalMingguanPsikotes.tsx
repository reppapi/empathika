/** Komponen grid jadwal mingguan khusus psikotes premium/berbayar (mengadaptasi pola JadwalMingguanGrid Konsultasi). */
"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AdminPsikotesPeserta } from "../../types/adminPsikotes";

export interface JadwalMingguanPsikotesProps {
  pesertaList: AdminPsikotesPeserta[];
  selesaiOverrides?: Record<string, boolean>;
  statusOverrides?: Record<string, "BELUM_MULAI" | "MENUNGGU_REVIEW" | "SELESAI">;
  onSelectPeserta: (peserta: AdminPsikotesPeserta) => void;
  isLoading?: boolean;
}

const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMondayOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function parsePesertaDateTime(peserta: AdminPsikotesPeserta): {
  dateKey: string;
  timeStr: string;
  minutes: number;
} | null {
  const raw = peserta.rawTanggal || peserta.tanggal;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) return null;

  const dateKey = formatDateKey(parsed);
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  return {
    dateKey,
    timeStr: `${hh}:${mm} WIB`,
    minutes: parsed.getHours() * 60 + parsed.getMinutes(),
  };
}

export default function JadwalMingguanPsikotes({
  pesertaList,
  selesaiOverrides = {},
  statusOverrides = {},
  onSelectPeserta,
  isLoading = false,
}: JadwalMingguanPsikotesProps) {
  const today = useMemo(() => new Date(), []);
  const todayDateKey = useMemo(() => formatDateKey(today), [today]);
  const currentMonday = useMemo(() => getMondayOfWeek(today), [today]);
  const [weekOffset, setWeekOffset] = useState(0);

  const activeMonday = useMemo(() => {
    const d = new Date(currentMonday);
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [currentMonday, weekOffset]);

  const canGoPrevWeek = weekOffset > -26; // Maksimal 6 bulan ke belakang
  const isCurrentWeek = weekOffset === 0;

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(activeMonday);
      d.setDate(activeMonday.getDate() + idx);
      const dateKey = formatDateKey(d);
      return {
        dayName: DAY_NAMES[idx],
        dateKey,
        dateLabel: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
        isToday: dateKey === todayDateKey,
      };
    });
  }, [activeMonday, todayDateKey]);

  const weekRangeTitle = useMemo(() => {
    const start = new Date(activeMonday);
    const end = new Date(activeMonday);
    end.setDate(start.getDate() + 6);
    const startLabel = start.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    const endLabel = end.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${startLabel} – ${endLabel}`;
  }, [activeMonday]);

  const paidPeserta = useMemo(() => {
    return pesertaList.filter(
      (p) => p.jenisAkses === "Berbayar" && p.nama !== "Tamu Anonim"
    );
  }, [pesertaList]);

  return (
    <div className="bg-white border border-gray-100 shadow-sm rounded-2xl p-6 sm:p-8 font-poppins">
      <h2 className="text-xl font-bold text-gray-900 mb-1">Jadwal Mingguan Psikotes</h2>
      <p className="text-gray-500 text-sm mb-6">
        Lihat ringkasan jadwal pelaksanaan psikotes premium dalam satu minggu
      </p>

      {/* Week Selector */}
      <div className="flex items-center gap-3 text-[13px] font-bold text-gray-800 mb-4">
        <button
          type="button"
          onClick={() => canGoPrevWeek && setWeekOffset((w) => w - 1)}
          disabled={!canGoPrevWeek}
          aria-label="Minggu Sebelumnya"
          title={canGoPrevWeek ? "Minggu Sebelumnya" : "Batas riwayat maksimal 6 bulan ke belakang"}
          className={`p-1.5 rounded-full transition-colors border border-gray-200 ${
            canGoPrevWeek
              ? "hover:bg-gray-100 text-gray-600 cursor-pointer"
              : "opacity-30 text-gray-300 cursor-not-allowed bg-gray-50"
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-semibold text-gray-900 min-w-[160px] text-center">
          {weekRangeTitle}
        </span>
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w + 1)}
          aria-label="Minggu Berikutnya"
          title="Minggu Berikutnya"
          className="p-1.5 hover:bg-gray-100 rounded-full transition-colors border border-gray-200 text-gray-600 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        {!isCurrentWeek && (
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className="text-xs px-2.5 py-1 font-semibold text-[#561269] bg-purple-50 hover:bg-purple-100 rounded-lg border border-purple-200 transition-colors ml-1 cursor-pointer"
          >
            Minggu Ini
          </button>
        )}
      </div>

      {/* Weekly Grid */}
      <div className="overflow-x-auto border border-gray-200 rounded-xl admin-table-scrollbar">
        <div className="w-full min-w-[780px] md:min-w-full max-h-[420px] overflow-y-auto admin-table-scrollbar">
          {/* Header */}
          <div className="sticky top-0 z-10 grid grid-cols-7 border-b border-gray-200 bg-gray-50/95 backdrop-blur-xs shadow-2xs">
            {weekDays.map((wd) => (
              <div
                key={wd.dateKey}
                className={`py-3 flex flex-col items-center justify-center border-r border-gray-200 last:border-0 ${
                  wd.isToday ? "bg-purple-50/80 ring-1 ring-inset ring-[#561269]/20" : ""
                }`}
              >
                <span
                  className={`text-[13px] font-bold ${
                    wd.isToday ? "text-[#561269]" : "text-gray-800"
                  }`}
                >
                  {wd.dayName}
                </span>
                <span
                  className={`text-[11px] ${
                    wd.isToday ? "text-[#561269] font-bold" : "text-gray-500"
                  }`}
                >
                  {wd.dateLabel}
                </span>
              </div>
            ))}
          </div>

          {/* Grid Body */}
          <div className="grid grid-cols-7 min-h-[360px] divide-x divide-gray-200">
            {weekDays.map((wd) => {
              const itemsForDay = paidPeserta
                .map((p) => ({ peserta: p, dt: parsePesertaDateTime(p) }))
                .filter((entry) => entry.dt && entry.dt.dateKey === wd.dateKey)
                .sort((a, b) => (a.dt?.minutes || 0) - (b.dt?.minutes || 0));

              const isPastDay = wd.dateKey < todayDateKey;

              return (
                <div
                  key={wd.dateKey}
                  className={`p-2 flex flex-col gap-2 ${
                    wd.isToday
                      ? "bg-purple-50/25 ring-1 ring-inset ring-[#561269]/20"
                      : isPastDay
                        ? "bg-gray-50/40"
                        : "bg-white"
                  }`}
                >
                  {isLoading && paidPeserta.length === 0 ? (
                    <div className="flex flex-col gap-2 animate-pulse py-1">
                      <div className="h-16 bg-gray-200/60 rounded-xl" />
                      <div className="h-14 bg-gray-100/70 rounded-xl" />
                    </div>
                  ) : itemsForDay.length > 0 ? (
                    itemsForDay.map(({ peserta, dt }) => {
                      const idKey = String(peserta.id);
                      const defaultSelesai =
                        peserta.status === "Selesai" ||
                        peserta.status_pengerjaan === "SELESAI" ||
                        Boolean(peserta.hasil);
                      const isSelesai =
                        statusOverrides[idKey] !== undefined
                          ? statusOverrides[idKey] === "SELESAI"
                          : selesaiOverrides[idKey] !== undefined
                          ? selesaiOverrides[idKey]
                          : defaultSelesai;
                      const isDireview =
                        !isSelesai &&
                        (statusOverrides[idKey] !== undefined
                          ? statusOverrides[idKey] === "MENUNGGU_REVIEW"
                          : peserta.status === "Menunggu Review" ||
                            peserta.status_pengerjaan === "MENUNGGU_REVIEW");

                      const namaPsikolog =
                        peserta.psikolog?.nama_gelar || peserta.psikolog?.nama || "";

                      return (
                        <div
                          key={idKey}
                          onClick={() => onSelectPeserta(peserta)}
                          className={`rounded-xl p-2.5 flex flex-col gap-1.5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:scale-[1.01] overflow-hidden ${
                            isSelesai
                              ? "bg-gray-100/85 border border-gray-200/90 text-gray-500"
                              : isDireview
                              ? "bg-purple-50/80 border border-purple-200"
                              : "bg-[#E8F3ED] border border-[#b4d6be]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 flex-wrap">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isSelesai
                                    ? "bg-gray-400"
                                    : isDireview
                                    ? "bg-[#561269]"
                                    : "bg-green-600"
                                }`}
                              />
                              <span
                                className={`text-[11px] sm:text-xs font-bold whitespace-nowrap ${
                                  isSelesai
                                    ? "text-gray-600"
                                    : isDireview
                                    ? "text-[#561269]"
                                    : "text-[#185e26]"
                                }`}
                              >
                                {dt?.timeStr || "—"}
                              </span>
                            </div>
                            {isSelesai ? (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-gray-200 text-gray-600 shrink-0">
                                Selesai
                              </span>
                            ) : isDireview ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white text-[#561269] border border-purple-200 shadow-2xs shrink-0">
                                Direview
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white text-[#185e26] border border-[#b4d6be] shadow-2xs shrink-0">
                                Offline
                              </span>
                            )}
                          </div>

                          <p
                            className={`text-xs font-bold leading-tight mt-0.5 line-clamp-1 ${
                              isSelesai ? "text-gray-700" : "text-gray-900"
                            }`}
                          >
                            {peserta.paket}
                          </p>

                          <div
                            className={`text-[10px] flex flex-col mt-0.5 leading-tight gap-0.5 ${
                              isSelesai ? "text-gray-500" : "text-gray-600"
                            }`}
                          >
                            <span className="truncate">
                              Peserta:{" "}
                              <strong className={isSelesai ? "text-gray-700" : "text-gray-800"}>
                                {peserta.nama}
                              </strong>
                            </span>
                            {namaPsikolog && (
                              <span className="truncate">Psikolog: {namaPsikolog}</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="h-full flex items-center justify-center py-16">
                      <span className="text-xs text-gray-300 italic select-none">
                        Tidak ada jadwal
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-6 mt-6 ml-1 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-green-600"></span>
          <span className="text-xs font-bold text-gray-700">Jadwal Aktif / Terjadwal</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#561269]"></span>
          <span className="text-xs font-bold text-[#561269]">Sedang Direview</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-gray-400"></span>
          <span className="text-xs font-bold text-gray-500">Selesai</span>
        </div>
        <span className="text-[11px] text-gray-400">
          * Klik kartu jadwal untuk melihat detail peserta dan menandai status selesai.
        </span>
      </div>
    </div>
  );
}

