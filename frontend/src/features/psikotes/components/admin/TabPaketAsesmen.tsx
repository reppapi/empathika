/** Tab tabel katalog paket layanan asesmen (Online & Offline) di menu Psikotes & Asesmen. */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Layers } from "lucide-react";
import {
  AdminDataTable,
  AdminTableContainer,
  AdminSearchInput,
  AdminStatusBadge,
  ColumnDef,
} from "@/components/shared/AdminDataTable";
import {
  ActionButtonDetail,
  ActionButtonDelete,
} from "@/components/shared/TableActionButtons";
import { AdminDeleteModal } from "@/components/shared/AdminDeleteModal";
import type { LayananApiResponse } from "@/services/layanan.service";

export interface TabPaketAsesmenProps {
  asesmenList: LayananApiResponse[];
  isLoading?: boolean;
  onToggleStatus: (item: LayananApiResponse) => Promise<void>;
  onDelete: (item: LayananApiResponse) => Promise<void>;
}

function formatRupiah(val: number | string | null | undefined): string {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return "-";
  return `Rp ${n.toLocaleString("id-ID")}`;
}

export default function TabPaketAsesmen({
  asesmenList,
  isLoading = false,
  onToggleStatus,
  onDelete,
}: TabPaketAsesmenProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [itemToDelete, setItemToDelete] = useState<LayananApiResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredList = asesmenList.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      String(item.nama || "").toLowerCase().includes(q) ||
      String(item.metode || "").toLowerCase().includes(q) ||
      String(item.deskripsi || "").toLowerCase().includes(q)
    );
  });

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(itemToDelete);
      setItemToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: ColumnDef<LayananApiResponse>[] = [
    {
      key: "no",
      header: "No",
      align: "center",
      width: "60px",
      render: (_item, index) => (
        <span className="text-xs font-bold text-gray-500 tabular-nums">
          {index + 1}
        </span>
      ),
    },
    {
      key: "nama",
      header: "Paket Asesmen",
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 shrink-0 rounded-xl overflow-hidden bg-purple-50 border border-purple-100 flex items-center justify-center">
            {item.banner_url ? (
              <img src={item.banner_url} alt={item.nama} className="h-full w-full object-cover" />
            ) : (
              <Layers className="w-5 h-5 text-[#561269]" />
            )}
          </div>
          <div className="flex flex-col">
            <Link
              href={`/admin/psikotes/asesmen/${item.id}` as any}
              className="font-extrabold text-gray-900 leading-tight hover:text-[#561269] transition-colors"
            >
              {item.nama}
            </Link>
          </div>
        </div>
      ),
    },
    {
      key: "hargaOnline",
      header: "Harga Online",
      render: (item) => {
        const t: any = item.tarif_tenaga_ahli || {};
        const onlinePrice = t?.asesmen?.online ?? t?.online ?? null;
        return (
          <span className="text-sm font-semibold text-gray-900 tabular-nums whitespace-nowrap">
            {formatRupiah(onlinePrice)}
          </span>
        );
      },
    },
    {
      key: "hargaOffline",
      header: "Harga Offline",
      render: (item) => {
        const t: any = item.tarif_tenaga_ahli || {};
        const wk = t?.asesmen?.offline?.weekday ?? t?.offline?.weekday ?? item.harga_weekday;
        const wknd = t?.asesmen?.offline?.weekend ?? t?.offline?.weekend ?? item.harga_weekend;
        const wkStr = formatRupiah(wk);
        const wkndStr = formatRupiah(wknd);
        if (wkStr === "-" && wkndStr === "-") {
          return <span className="text-sm text-gray-400">-</span>;
        }
        return (
          <div className="flex flex-col text-xs tabular-nums whitespace-nowrap">
            <span className="font-semibold text-gray-900">Weekday: {wkStr}</span>
            <span className="text-gray-500">Weekend: {wkndStr}</span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (item) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleStatus(item);
          }}
          className="cursor-pointer transition-transform active:scale-95 mx-auto flex items-center justify-center"
          title="Klik untuk ubah status Aktif / Nonaktif"
        >
          <AdminStatusBadge variant={item.aktif ? "success" : "neutral"} className="w-24">
            {item.aktif ? "Aktif" : "Nonaktif"}
          </AdminStatusBadge>
        </button>
      ),
    },
    {
      key: "aksi",
      header: "Aksi",
      align: "center",
      render: (item) => (
        <div
          className="flex items-center justify-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <ActionButtonDetail
            href={`/admin/psikotes/asesmen/${item.id}`}
            title="Detail Paket Asesmen"
          />
          <ActionButtonDelete
            onClick={() => setItemToDelete(item)}
            title="Hapus Paket Asesmen"
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight">
          Katalog Paket Asesmen
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Kelola paket layanan asesmen Online &amp; Offline, harga, spesifikasi layanan, dan status ketersediaannya.
        </p>
      </div>

      <AdminTableContainer>
        <div className="flex justify-end mb-4">
          <div className="w-full sm:w-64">
            <AdminSearchInput
              placeholder="Cari paket asesmen..."
              value={searchQuery}
              onChange={setSearchQuery}
              className="!w-full lg:!w-full"
            />
          </div>
        </div>

        <AdminDataTable
          columns={columns}
          data={filteredList}
          keyExtractor={(item) => String(item.id)}
          onRowClick={(item) => router.push(`/admin/psikotes/asesmen/${item.id}` as any)}
          isLoading={isLoading}
          loadingMessage="Memuat katalog paket asesmen..."
          emptyMessage="Belum ada paket asesmen yang terdaftar."
        />
      </AdminTableContainer>

      <AdminDeleteModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => !isDeleting && setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        itemType="paket asesmen"
        itemName={itemToDelete?.nama}
        isLoading={isDeleting}
      />
    </div>
  );
}

