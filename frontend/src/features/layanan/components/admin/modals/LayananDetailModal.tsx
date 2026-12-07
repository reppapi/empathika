"use client"

import React from "react"
import { X, Eye, Edit, Image as ImageIcon, Calendar, Clock } from "lucide-react"
import { AdminLayananItem } from "../../../data/adminLayananData"
import { formatDateIndo } from "../../../utils/layananHelpers"

interface LayananDetailModalProps {
  selectedDetail: AdminLayananItem | null
  activeCategory: string
  onClose: () => void
  onToggleStatus: (item: AdminLayananItem) => void
  onUpdateDetail: React.Dispatch<React.SetStateAction<AdminLayananItem | null>>
  onEdit: (item: AdminLayananItem, targetCat: string) => void
  formatPrice: (val: unknown, fallbackStr?: string) => string
}

export default function LayananDetailModal({
  selectedDetail,
  activeCategory,
  onClose,
  onToggleStatus,
  onUpdateDetail,
  onEdit,
  formatPrice,
}: LayananDetailModalProps) {
  if (!selectedDetail) return null

  const isDetailPartnership = selectedDetail.kategoriId === "03" || selectedDetail.kategoriId === "04"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-7 shadow-xl relative border border-gray-100 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-[#561269] flex items-center justify-center font-bold">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">{selectedDetail.layanan}</h3>
            <p className="text-xs text-gray-500">Detail Informasi Layanan</p>
          </div>
        </div>

        <div className="space-y-3.5 text-sm">
          <div className="p-3 bg-gray-50 rounded-xl">
            <span className="text-xs text-gray-500 font-medium block mb-1">Deskripsi</span>
            <p className="text-gray-800 leading-relaxed text-xs whitespace-pre-wrap">
              {selectedDetail.deskripsi || "Tidak ada deskripsi rinci untuk layanan ini."}
            </p>
          </div>

          <div className={`grid ${!isDetailPartnership ? "grid-cols-2" : "grid-cols-1"} gap-3`}>
            {!isDetailPartnership && (
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="text-xs text-gray-500 font-medium block">Metode Pelaksanaan</span>
                <span className="font-bold text-gray-900 mt-1 block">{selectedDetail.metode}</span>
              </div>
            )}
            <div className="p-3 bg-gray-50 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-500 font-medium block">Status Layanan</span>
                <span
                  className={`font-bold mt-1 block ${
                    selectedDetail.status === "Aktif" ? "text-emerald-600" : "text-gray-500"
                  }`}
                >
                  {selectedDetail.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onToggleStatus(selectedDetail)
                  onUpdateDetail((prev) =>
                    prev
                      ? {
                          ...prev,
                          status: prev.status === "Aktif" ? "Nonaktif" : "Aktif",
                          updatedAt: new Date().toISOString(),
                        }
                      : null
                  )
                }}
                className="px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                Ubah ke {selectedDetail.status === "Aktif" ? "Nonaktif" : "Aktif"}
              </button>
            </div>
          </div>

          {/* Detail Tarif Layanan */}
          {selectedDetail.kategoriId === "01" &&
            (() => {
              const t = selectedDetail.tarif_tenaga_ahli
              const expertConfigs = [
                {
                  key: "psikolog",
                  label: "Psikolog",
                  data: t?.psikolog,
                  cardClass: "bg-purple-50/70 border-purple-200/80",
                  titleClass: "text-[#561269]",
                  dotClass: "bg-[#561269]",
                  badgeClass: "text-purple-700 bg-purple-100/90",
                  dividerClass: "border-purple-100/80",
                },
                {
                  key: "konselor",
                  label: "Konselor",
                  data: t?.konselor,
                  cardClass: "bg-blue-50/70 border-blue-200/80",
                  titleClass: "text-blue-700",
                  dotClass: "bg-blue-600",
                  badgeClass: "text-blue-700 bg-blue-100",
                  dividerClass: "border-blue-100/80",
                },
                {
                  key: "peer",
                  label: "Peer Konselor",
                  data: t?.peer,
                  cardClass: "bg-emerald-50/70 border-emerald-200/80",
                  titleClass: "text-emerald-700",
                  dotClass: "bg-emerald-600",
                  badgeClass: "text-emerald-700 bg-emerald-100",
                  dividerClass: "border-emerald-100/80",
                },
              ].filter((cfg) => cfg.data && (Number(cfg.data.weekday) > 0 || Number(cfg.data.weekend) > 0))

              return (
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#561269] block">
                    Tarif Konsultasi per Tenaga Ahli ({expertConfigs.length || 1} Tenaga Ahli Tersedia)
                  </span>
                  {expertConfigs.length > 0 ? (
                    <div
                      className={`grid grid-cols-1 ${
                        expertConfigs.length === 1
                          ? "sm:grid-cols-1 max-w-sm"
                          : expertConfigs.length === 2
                          ? "sm:grid-cols-2"
                          : "sm:grid-cols-3"
                      } gap-3`}
                    >
                      {expertConfigs.map((cfg) => (
                        <div key={cfg.key} className={`p-3.5 border rounded-xl space-y-2 ${cfg.cardClass}`}>
                          <div className="flex items-center justify-between">
                            <span className={`flex items-center gap-1.5 font-bold text-xs ${cfg.titleClass}`}>
                              <span className={`w-2 h-2 rounded-full ${cfg.dotClass}`} />
                              {cfg.label}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${cfg.badgeClass}`}>
                              Tersedia
                            </span>
                          </div>
                          <div className={`space-y-1.5 pt-1 border-t text-xs ${cfg.dividerClass}`}>
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-gray-500 text-[11px] shrink-0">Weekday:</span>
                              <span className="font-bold text-gray-900 whitespace-nowrap tabular-nums text-right text-xs">
                                {formatPrice(cfg.data!.weekday, selectedDetail.weekday)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-gray-500 text-[11px] shrink-0">Weekend:</span>
                              <span className="font-bold text-gray-900 whitespace-nowrap tabular-nums text-right text-xs">
                                {formatPrice(cfg.data!.weekend, selectedDetail.weekend)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3.5 bg-purple-50/70 border border-purple-200/80 rounded-xl space-y-2 max-w-sm">
                      <span className="font-bold text-xs text-[#561269]">Tarif Layanan</span>
                      <div className="space-y-1.5 pt-1 border-t border-purple-100/80 text-xs">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-gray-500 text-[11px]">Weekday:</span>
                          <span className="font-bold text-gray-900">{formatPrice(selectedDetail.weekday)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-gray-500 text-[11px]">Weekend:</span>
                          <span className="font-bold text-gray-900">{formatPrice(selectedDetail.weekend)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })()}

          {/* Galeri Foto Kegiatan atau Banner */}
          {(() => {
            const rawFotos = selectedDetail.foto_kegiatan || (selectedDetail.tarif_tenaga_ahli as any)?.foto_kegiatan
            const fotos: string[] =
              Array.isArray(rawFotos) && rawFotos.length > 0
                ? rawFotos.filter(Boolean)
                : selectedDetail.bannerUrl
                ? [selectedDetail.bannerUrl]
                : []

            if (isDetailPartnership) {
              return (
                <div className="p-3.5 bg-gray-50 border border-gray-100 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#561269]" />
                      Pratinjau Foto Kegiatan (Maksimal 3 Foto)
                    </span>
                    <span className="text-[11px] text-gray-500 font-medium">{fotos.length} dari 3 foto terisi</span>
                  </div>

                  {fotos.length === 0 ? (
                    <div className="py-6 text-center border-2 border-dashed border-gray-200 rounded-xl bg-white">
                      <ImageIcon className="w-7 h-7 text-gray-300 mx-auto mb-1.5" />
                      <p className="text-xs text-gray-500 font-medium">Belum ada foto kegiatan yang diunggah.</p>
                      <p className="text-[10px] text-gray-400">Unggah foto kegiatan melalui tombol Edit Layanan.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[0, 1, 2].map((idx) => {
                        const url = fotos[idx]
                        return (
                          <div
                            key={idx}
                            className={`relative rounded-xl overflow-hidden border ${
                              url ? "border-purple-200 bg-white" : "border-dashed border-gray-200 bg-gray-100/60"
                            } flex flex-col justify-between min-h-[125px]`}
                          >
                            {url ? (
                              <>
                                <div className="w-full h-24 relative bg-gray-100 overflow-hidden">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={url}
                                    alt={`Foto Kegiatan ${idx + 1}`}
                                    className="w-full h-full object-cover transition-transform duration-200 hover:scale-105"
                                  />
                                </div>
                                <div className="w-full px-2.5 py-1.5 bg-white flex items-center justify-between border-t border-purple-100 text-[10px]">
                                  <span className="font-bold text-gray-700">
                                    {idx === 0 ? "⭐ Foto 1 (Utama)" : `Foto ${idx + 1}`}
                                  </span>
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#561269] hover:underline font-semibold"
                                  >
                                    Buka
                                  </a>
                                </div>
                              </>
                            ) : (
                              <div className="text-center p-4 text-gray-400 my-auto">
                                <ImageIcon className="w-5 h-5 mx-auto mb-1 opacity-40" />
                                <span className="text-[10px] font-medium block">Foto {idx + 1} Kosong</span>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            }

            if (selectedDetail.bannerUrl) {
              return (
                <div className="p-3.5 bg-gray-50 border border-gray-100 rounded-xl space-y-2">
                  <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#561269]" />
                    Poster / Banner Layanan
                  </span>
                  <div className="relative rounded-xl overflow-hidden border border-purple-200 bg-white max-w-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={selectedDetail.bannerUrl} alt={selectedDetail.layanan} className="w-full h-32 object-cover" />
                    <div className="px-2.5 py-1.5 bg-white flex items-center justify-between border-t border-purple-100 text-[10px]">
                      <span className="font-bold text-gray-700">Banner Tampilan</span>
                      <a
                        href={selectedDetail.bannerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#561269] hover:underline font-semibold"
                      >
                        Buka Penuh
                      </a>
                    </div>
                  </div>
                </div>
              )
            }

            return null
          })()}

          {/* Audit Log */}
          <div className="p-3.5 bg-gray-50 border border-gray-100 rounded-xl space-y-2">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
              Informasi Aktivitas Data (Audit Log)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2 text-gray-600 bg-white px-3 py-2 rounded-lg border border-gray-100">
                <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="text-gray-500">Dibuat:</span>
                <span className="font-semibold text-gray-800 ml-auto tabular-nums">
                  {formatDateIndo(selectedDetail.createdAt)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-gray-600 bg-white px-3 py-2 rounded-lg border border-gray-100">
                <Clock className="w-3.5 h-3.5 text-[#561269] shrink-0" />
                <span className="text-gray-500">Terakhir Diperbarui:</span>
                <span className="font-semibold text-gray-800 ml-auto tabular-nums">
                  {formatDateIndo(selectedDetail.updatedAt)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => onEdit(selectedDetail, selectedDetail.kategoriId || activeCategory)}
            className="px-5 py-2 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-bold text-xs shadow-sm hover:shadow-md transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Edit className="w-3.5 h-3.5" />
            Edit Layanan
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-100 transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}
