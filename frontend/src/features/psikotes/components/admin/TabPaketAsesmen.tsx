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
  ActionButtonEdit,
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
              href={`/admin/layanan/asesmen/${item.id}` as any}
              className="font-extrabold text-gray-900 leading-tight hover:text-[#561269] transition-colors"
            >
              {item.nama}
            </Link>
            <span className="text-[11px] text-gray-400 line-clamp-1 mt-0.5 max-w-[260px]">
              {item.deskripsi || "Layanan asesmen psikologis Empathika"}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "metode",
      header: "Metode",
      render: (item) => {
        const metode = String(item.metode || "Online & Offline");
        const isBoth = metode.toLowerCase().includes("online") && metode.toLowerCase().includes("offline");
        const isOnline = !isBoth && metode.toLowerCase().includes("online");
        return (
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
              isBoth
                ? "bg-purple-50 text-[#561269] border border-purple-200"
                : isOnline
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {metode}
          </span>
        );
      },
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
      header: "Tarif Offline (Wk / Wknd)",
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
            <span className="font-semibold text-gray-900">Wk: {wkStr}</span>
            <span className="text-gray-500">Wknd: {wkndStr}</span>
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
            href={`/admin/layanan/asesmen/${item.id}`}
            title="Detail Paket Asesmen"
          />
          <ActionButtonEdit
            href={`/admin/layanan/edit/${item.id}?category=05`}
            title="Edit Paket Asesmen"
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
          Kelola paket layanan asesmen Online &amp; Offline beserta harga dan tautan instrumen skrining.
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
          onRowClick={(item) => router.push(`/admin/layanan/asesmen/${item.id}` as any)}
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

