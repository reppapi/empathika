"use client"

import React, { useMemo } from "react"
import Link from "next/link"
import { CalendarClock, CheckCircle2, ChevronDown } from "lucide-react"
import { AdminLayananItem } from "../../data/adminLayananData"
import ClientErrorState from "@/components/shared/ClientErrorState"
import {
  ActionButtonDetail,
  ActionButtonEdit,
  ActionButtonDelete,
} from "@/components/shared/TableActionButtons"
import { AdminSummaryCard } from "@/components/shared/AdminSummaryCard"
import {
  AdminDataTable,
  AdminTableContainer,
  AdminSearchInput,
  AdminFilterTabItem,
  AdminStatusBadge,
  ColumnDef,
} from "@/components/shared/AdminDataTable"
import { AdminDeleteModal } from "@/components/shared/AdminDeleteModal"
import { useAdminLayanan } from "../../hooks/useAdminLayanan"
import { parseRupiahNumber, formatRupiahStandard } from "../../utils/layananHelpers"
import LayananDetailModal from "./modals/LayananDetailModal"
import TabPaketAsesmen from "@/features/asesmen/components/admin/TabPaketAsesmen"

export default function AdminLayananView() {
  const {
    router,
    adminCategories,
    activeCategory,
    searchQuery,
    filteredLayanan,
    isLoading,
    isError,
    selectedDetail,
    setSelectedDetail,
    itemToDelete,
    setItemToDelete,
    isDeleting,
    toastMsg,
    expandedRowId,
    isKonsultasi,
    isPartnership,
    toggleExpand,
    handleCategoryChange,
    handleSearchChange,
    fetchLayanan,
    handleToggleStatus,
    handleConfirmDelete,
    formatPrice,
  } = useAdminLayanan()

  const columns: ColumnDef<AdminLayananItem>[] = useMemo(() => {
    const getActiveExperts = (item: AdminLayananItem) => {
      const t = item.tarif_tenaga_ahli
      const list: { label: string; weekday: unknown; weekend: unknown }[] = []
      if (t?.psikolog && (Number(t.psikolog.weekday) > 0 || Number(t.psikolog.weekend) > 0)) {
        list.push({ label: "Psikolog", weekday: t.psikolog.weekday, weekend: t.psikolog.weekend })
      }
      if (t?.konselor && (Number(t.konselor.weekday) > 0 || Number(t.konselor.weekend) > 0)) {
        list.push({ label: "Konselor", weekday: t.konselor.weekday, weekend: t.konselor.weekend })
      }
      if (t?.peer && (Number(t.peer.weekday) > 0 || Number(t.peer.weekend) > 0)) {
        list.push({ label: "Peer", weekday: t.peer.weekday, weekend: t.peer.weekend })
      }
      return list
    }

    const baseCols: ColumnDef<AdminLayananItem>[] = [
      {
        key: "no",
        header: "No",
        align: "center",
        width: "60px",
        render: (_: AdminLayananItem, index: number) => (
          <span className="font-semibold text-gray-500">{index + 1}</span>
        ),
      },
      {
        key: "layanan",
        header: "Layanan",
        render: (item: AdminLayananItem) => {
          const isExpanded = expandedRowId === item.id
          return (
            <div className="flex items-center gap-2.5">
              {isKonsultasi && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleExpand(item.id)
                  }}
                  className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 border ${
                    isExpanded
                      ? "bg-[#561269] text-white border-[#561269] shadow-xs"
                      : "bg-purple-50 text-[#561269] hover:bg-purple-100 hover:border-purple-300 border-purple-200/80 shadow-2xs"
                  }`}
                  title={isExpanded ? "Tutup rincian tarif tenaga ahli" : "Buka rincian tarif 3 tenaga ahli"}
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
              <span
                onClick={() => isKonsultasi && toggleExpand(item.id)}
                className={`font-extrabold text-gray-900 leading-tight ${
                  isKonsultasi ? "cursor-pointer hover:text-[#561269] transition-colors" : ""
                }`}
                title={isKonsultasi ? (isExpanded ? "Tutup rincian tarif" : "Klik untuk buka rincian tarif") : undefined}
              >
                {item.layanan}
              </span>
            </div>
          )
        },
      },
    ]

    if (!isPartnership) {
      baseCols.push(
        {
          key: "metode",
          header: "Metode Pelaksanaan",
          width: "180px",
          render: (item: AdminLayananItem) => (
            <span className="text-gray-700 font-medium text-xs sm:text-sm">{item.metode}</span>
          ),
        },
        {
          key: "weekday",
          header: "Weekday",
          width: "180px",
          className: "whitespace-nowrap",
          render: (item: AdminLayananItem) => {
            if (isKonsultasi) {
              const activeExperts = getActiveExperts(item)
              if (activeExperts.length === 0) {
                return (
                  <span className="text-gray-900 font-bold text-xs sm:text-sm tabular-nums whitespace-nowrap">
                    {formatPrice(item.weekday)}
                  </span>
                )
              }
              const first = activeExperts[0]
              return (
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="text-gray-900 font-bold text-xs sm:text-sm tabular-nums">
                    {formatPrice(first.weekday, item.weekday)}
                  </span>
                  <span className="text-[10px] font-bold text-[#561269] bg-purple-100 px-1.5 py-0.5 rounded">
                    {first.label}
                  </span>
                  {activeExperts.length > 1 && (
                    <span className="text-[10px] text-gray-500 font-semibold" title={`${activeExperts.length} tenaga ahli tersedia`}>
                      +{activeExperts.length - 1}
                    </span>
                  )}
                </div>
              )
            }
            return (
              <span className="text-gray-900 font-bold text-xs sm:text-sm tabular-nums whitespace-nowrap">
                {formatRupiahStandard(item.weekday)}
              </span>
            )
          },
        },
        {
          key: "weekend",
          header: "Weekend",
          width: "180px",
          className: "whitespace-nowrap",
          render: (item: AdminLayananItem) => {
            if (isKonsultasi) {
              const activeExperts = getActiveExperts(item)
              if (activeExperts.length === 0) {
                const wkndVal = parseRupiahNumber(item.weekend)
                if (!item.weekend || wkndVal === 0) {
                  return (
                    <div className="flex items-center justify-center w-full">
                      <span className="text-gray-400 font-semibold text-sm whitespace-nowrap">-</span>
                    </div>
                  )
                }
                return (
                  <span className="text-gray-900 font-bold text-xs sm:text-sm tabular-nums whitespace-nowrap">
                    {formatPrice(item.weekend)}
                  </span>
                )
              }
              const first = activeExperts[0]
              return (
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="text-gray-900 font-bold text-xs sm:text-sm tabular-nums">
                    {formatPrice(first.weekend, item.weekend)}
                  </span>
                  <span className="text-[10px] font-bold text-[#561269] bg-purple-100 px-1.5 py-0.5 rounded">
                    {first.label}
                  </span>
                  {activeExperts.length > 1 && (
                    <span className="text-[10px] text-gray-500 font-semibold" title={`${activeExperts.length} tenaga ahli tersedia`}>
                      +{activeExperts.length - 1}
                    </span>
                  )}
                </div>
              )
            }
            const wkndVal = parseRupiahNumber(item.weekend)
            if (!item.weekend || wkndVal === 0) {
              return (
                <div className="flex items-center justify-center w-full">
                  <span className="text-gray-400 font-semibold text-sm whitespace-nowrap">-</span>
                </div>
              )
            }
            return (
              <span className="text-gray-900 font-bold text-xs sm:text-sm tabular-nums whitespace-nowrap">
                {formatRupiahStandard(item.weekend)}
              </span>
            )
          },
        }
      )
    }

    baseCols.push(
      {
        key: "status",
        header: "Status",
        align: "center",
        width: isPartnership ? "180px" : "140px",
        render: (item: AdminLayananItem) => (
          <button
            type="button"
            onClick={() => handleToggleStatus(item)}
            className="cursor-pointer transition-transform active:scale-95 group flex items-center justify-center mx-auto"
            title="Klik untuk ubah status Aktif / Nonaktif"
          >
            <AdminStatusBadge
              variant={item.status === "Aktif" ? "success" : "neutral"}
              className="w-28 cursor-pointer group-hover:opacity-80 transition-opacity"
            >
              {item.status}
            </AdminStatusBadge>
          </button>
        ),
      },
      {
        key: "aksi",
        header: "Aksi",
        align: "center",
        width: isPartnership ? "180px" : "150px",
        render: (item: AdminLayananItem) => (
          <div className="flex items-center justify-center gap-1.5 sm:gap-2">
            <ActionButtonDetail onClick={() => setSelectedDetail(item)} title="Lihat Detail" />
            <ActionButtonEdit
              onClick={() => {
                if (typeof window !== "undefined") {
                  try {
                    sessionStorage.setItem("empathika_edit_item", JSON.stringify(item))
                  } catch {}
                }
                router.push(`/admin/layanan/edit/${item.id}?category=${item.kategoriId || activeCategory}`)
              }}
              title="Edit Layanan"
            />
            <ActionButtonDelete onClick={() => setItemToDelete(item)} title="Hapus Layanan" />
          </div>
        ),
      }
    )

    return baseCols
  }, [isKonsultasi, isPartnership, router, expandedRowId])

  return (
    <div className="flex flex-col gap-6 font-poppins pb-16 relative">
      {toastMsg && (
        <div className="fixed top-6 right-6 z-50 p-4 rounded-2xl bg-emerald-600 text-white shadow-xl flex items-center gap-3 animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="text-sm font-semibold">{toastMsg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="w-full sm:w-72 md:w-80">
          <AdminSummaryCard
            label="Total Layanan"
            value={filteredLayanan.length}
            icon={<CalendarClock className="w-6 h-6 text-[#561269]" />}
            iconBgColor="bg-purple-50 text-[#561269]"
          />
        </div>
        <Link
          href={`/admin/layanan/tambah?category=${activeCategory}`}
          className="self-start sm:self-center flex items-center gap-2 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] px-6 py-2.5 text-sm font-bold text-gray-950 shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer shrink-0"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2.5}
            stroke="currentColor"
            className="h-4 w-4"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Tambah Layanan
        </Link>
      </div>

      <AdminTableContainer>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-6">
          <div className="flex items-center gap-6 sm:gap-8 border-b border-transparent overflow-x-auto pb-1 text-sm">
            {adminCategories.map((cat) => (
              <AdminFilterTabItem
                key={cat.id}
                label={cat.title}
                isActive={activeCategory === cat.id}
                onClick={() => handleCategoryChange(cat.id)}
              />
            ))}
          </div>

          <AdminSearchInput
            placeholder="Cari Layanan..."
            value={searchQuery}
            onChange={handleSearchChange}
          />
        </div>

        {isError && (
          <div className="my-6">
            <ClientErrorState
              message="Gagal memuat daftar layanan. Silakan periksa koneksi Anda dan coba lagi."
              onRetry={fetchLayanan}
              isRetrying={isLoading}
            />
          </div>
        )}

        {isLoading && !isError && (
          <div className="py-16 text-center text-gray-400 text-sm font-medium animate-pulse">
            Memuat data layanan dari server...
          </div>
        )}

        {!isLoading && !isError && activeCategory === "05" && (
          <TabPaketAsesmen />
        )}

        {!isLoading && !isError && activeCategory !== "05" && (
          <AdminDataTable
            columns={columns}
            data={filteredLayanan}
            minWidth={isKonsultasi ? "920px" : "760px"}
            keyExtractor={(item: AdminLayananItem) => item.id}
            emptyMessage="Tidak ada layanan yang ditemukan dalam kategori ini."
            renderSubRow={(item: AdminLayananItem) => {
              if (!isKonsultasi || expandedRowId !== item.id) return null

              const t = item.tarif_tenaga_ahli
              const expertConfigs = [
                {
                  key: "psikolog",
                  label: "Psikolog",
                  data: t?.psikolog,
                  cardClass: "bg-purple-50/60 border-purple-200/80",
                  titleClass: "text-[#561269]",
                  dotClass: "bg-[#561269]",
                  badgeClass: "text-purple-700 bg-purple-100/90",
                  dividerClass: "border-purple-100",
                },
                {
                  key: "konselor",
                  label: "Konselor",
                  data: t?.konselor,
                  cardClass: "bg-blue-50/60 border-blue-200/80",
                  titleClass: "text-blue-700",
                  dotClass: "bg-blue-600",
                  badgeClass: "text-blue-700 bg-blue-100",
                  dividerClass: "border-blue-100",
                },
                {
                  key: "peer",
                  label: "Peer Helper",
                  data: t?.peer,
                  cardClass: "bg-emerald-50/60 border-emerald-200/80",
                  titleClass: "text-emerald-700",
                  dotClass: "bg-emerald-600",
                  badgeClass: "text-emerald-700 bg-emerald-100",
                  dividerClass: "border-emerald-100",
                },
              ].filter((cfg) => cfg.data && (Number(cfg.data.weekday) > 0 || Number(cfg.data.weekend) > 0))

              return (
                <div className="py-2.5 px-2 animate-in fade-in slide-in-from-top-1 duration-200">
                  <div className="bg-white border border-purple-200/80 rounded-2xl p-4 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-gray-100">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#561269]" />
                        <span className="text-xs sm:text-sm font-extrabold text-gray-900">
                          Rincian Tarif Tenaga Ahli yang Tersedia &bull; {item.layanan} ({expertConfigs.length || 1} Tenaga Ahli)
                        </span>
                      </div>
                    </div>

                    {expertConfigs.length > 0 ? (
                      <div
                        className={`grid grid-cols-1 ${
                          expertConfigs.length === 1
                            ? "sm:grid-cols-1 max-w-sm"
                            : expertConfigs.length === 2
                            ? "sm:grid-cols-2 max-w-2xl"
                            : "sm:grid-cols-3"
                        } gap-3`}
                      >
                        {expertConfigs.map((cfg) => (
                          <div key={cfg.key} className={`p-3.5 border rounded-xl space-y-2 ${cfg.cardClass}`}>
                            <div className="flex items-center justify-between">
                              <span className={`text-xs font-extrabold flex items-center gap-1.5 ${cfg.titleClass}`}>
                                <span className={`w-2 h-2 rounded-full ${cfg.dotClass}`} />
                                {cfg.label}
                              </span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase ${cfg.badgeClass}`}>
                                Tersedia
                              </span>
                            </div>
                            <div className={`space-y-1.5 pt-1 border-t text-xs ${cfg.dividerClass}`}>
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-gray-500 text-[11px] shrink-0">Tarif Weekday:</span>
                                <span className="font-extrabold text-gray-900 tabular-nums whitespace-nowrap">
                                  {formatPrice(cfg.data!.weekday, item.weekday)}
                                </span>
                              </div>
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-gray-500 text-[11px] shrink-0">Tarif Weekend:</span>
                                <span className="font-extrabold text-gray-900 tabular-nums whitespace-nowrap">
                                  {formatPrice(cfg.data!.weekend, item.weekend)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3.5 bg-purple-50/60 border border-purple-200/80 rounded-xl space-y-2 max-w-sm">
                        <span className="text-xs font-extrabold text-[#561269]">Tarif Konsultasi</span>
                        <div className="space-y-1.5 pt-1 border-t border-purple-100 text-xs">
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-gray-500 text-[11px]">Tarif Weekday:</span>
                            <span className="font-extrabold text-gray-900">{formatPrice(item.weekday)}</span>
                          </div>
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-gray-500 text-[11px]">Tarif Weekend:</span>
                            <span className="font-extrabold text-gray-900">{formatPrice(item.weekend)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            }}
          />
        )}
      </AdminTableContainer>

      <LayananDetailModal
        selectedDetail={selectedDetail}
        activeCategory={activeCategory}
        onClose={() => setSelectedDetail(null)}
        onToggleStatus={handleToggleStatus}
        onUpdateDetail={setSelectedDetail}
        onEdit={(detail, targetCat) => {
          if (typeof window !== "undefined") {
            try {
              sessionStorage.setItem("empathika_edit_item", JSON.stringify(detail))
            } catch {}
          }
          setSelectedDetail(null)
          router.push(`/admin/layanan/edit/${detail.id}?category=${targetCat}`)
        }}
        formatPrice={formatPrice}
      />

      <AdminDeleteModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        itemType="layanan"
        itemName={itemToDelete?.layanan}
        isLoading={isDeleting}
      />
    </div>
  )
}
