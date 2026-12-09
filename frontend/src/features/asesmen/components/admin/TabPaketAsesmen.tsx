/** Tab tabel katalog modul asesmen offline (KatalogAsesmen) di menu Psikotes & Asesmen Admin. */
"use client";

import React, { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Layers, Plus, Pencil, X } from "lucide-react";
import {
  AdminDataTable,
  AdminTableContainer,
  AdminSearchInput,
  AdminStatusBadge,
  ColumnDef,
} from "@/components/shared/AdminDataTable";
import { ActionButtonDelete } from "@/components/shared/TableActionButtons";
import { AdminDeleteModal } from "@/components/shared/AdminDeleteModal";
import type { LayananApiResponse } from "@/services/layanan.service";

export interface TabPaketAsesmenProps {
  asesmenList?: LayananApiResponse[];
  isLoading?: boolean;
  onToggleStatus?: (item: LayananApiResponse) => Promise<void>;
  onDelete?: (item: LayananApiResponse) => Promise<void>;
  hideContainer?: boolean;
  externalSearchQuery?: string;
  externalOpenAdd?: number;
}

interface KatalogAsesmenItem {
  id: string;
  judul: string;
  kategori: string;
  deskripsi: string;
  urutan: number;
  aktif: boolean;
}

const KATEGORI_OPTIONS = [
  "Kepribadian",
  "Kesehatan Mental",
  "Kognitif",
  "Karier & Minat",
  "Kerja & Kepemimpinan",
] as const;

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("access_token") || sessionStorage.getItem("access_token") || ""
      : "";
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function TabPaketAsesmen(props: TabPaketAsesmenProps) {
  const { hideContainer = false, externalSearchQuery, externalOpenAdd } = props;
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const [searchQuery, setSearchQuery] = useState("");
  const [itemToDelete, setItemToDelete] = useState<KatalogAsesmenItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KatalogAsesmenItem | null>(null);
  const [formJudul, setFormJudul] = useState("");
  const [formKategori, setFormKategori] = useState<string>(KATEGORI_OPTIONS[0]);
  const [formDeskripsi, setFormDeskripsi] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const { data: items = [], isLoading, refetch } = useQuery<KatalogAsesmenItem[]>({
    queryKey: ["admin-katalog-asesmen"],
    queryFn: async () => {
      const res = await fetch(`${baseUrl}/asesmen/admin`, {
        headers: getAuthHeaders(),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Gagal memuat katalog asesmen");
      const json = (await res.json()) as { success: boolean; data: KatalogAsesmenItem[] };
      return Array.isArray(json?.data) ? json.data : [];
    },
  });

  useEffect(() => {
    if (externalOpenAdd && externalOpenAdd > 0) {
      setEditingItem(null);
      setFormJudul("");
      setFormKategori(KATEGORI_OPTIONS[0]);
      setFormDeskripsi("");
      setModalOpen(true);
    }
  }, [externalOpenAdd]);

  const effectiveSearch = externalSearchQuery !== undefined ? externalSearchQuery : searchQuery;
  const filteredList = useMemo(() => {
    const q = effectiveSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.judul.toLowerCase().includes(q) ||
        i.kategori.toLowerCase().includes(q) ||
        i.deskripsi.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormJudul("");
    setFormKategori(KATEGORI_OPTIONS[0]);
    setFormDeskripsi("");
    setModalOpen(true);
  };

  const openEditModal = (item: KatalogAsesmenItem) => {
    setEditingItem(item);
    setFormJudul(item.judul);
    setFormKategori(item.kategori);
    setFormDeskripsi(item.deskripsi);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formJudul.trim() || !formDeskripsi.trim()) return;
    setIsSaving(true);
    try {
      const url = editingItem ? `${baseUrl}/asesmen/${editingItem.id}` : `${baseUrl}/asesmen`;
      const method = editingItem ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        credentials: "include",
        body: JSON.stringify({
          judul: formJudul.trim(),
          kategori: formKategori,
          deskripsi: formDeskripsi.trim(),
          ...(editingItem ? {} : { urutan: items.length + 1 }),
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan modul asesmen");
      setModalOpen(false);
      await refetch();
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleAktif = async (item: KatalogAsesmenItem) => {
    await fetch(`${baseUrl}/asesmen/${item.id}`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ aktif: !item.aktif }),
    });
    await refetch();
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await fetch(`${baseUrl}/asesmen/${itemToDelete.id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
        credentials: "include",
      });
      setItemToDelete(null);
      await refetch();
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: ColumnDef<KatalogAsesmenItem>[] = [
    {
      key: "urutan",
      header: "No",
      align: "center",
      render: (item) => <span className="text-xs font-mono text-gray-500">{item.urutan}</span>,
    },
    {
      key: "judul",
      header: "Modul Asesmen",
      render: (item) => (
        <div className="max-w-md">
          <p className="font-bold text-gray-900">{item.judul}</p>
          <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">{item.deskripsi}</p>
        </div>
      ),
    },
    {
      key: "kategori",
      header: "Kategori",
      render: (item) => (
        <span className="text-xs font-semibold text-gray-700 whitespace-nowrap">
          {item.kategori}
        </span>
      ),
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
            handleToggleAktif(item);
          }}
          className="cursor-pointer"
          title="Klik untuk ubah status aktif/nonaktif"
        >
          <AdminStatusBadge variant={item.aktif ? "success" : "neutral"}>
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
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => openEditModal(item)}
            className="p-2 rounded-lg text-gray-500 hover:text-[#561269] hover:bg-purple-50 transition cursor-pointer"
            title="Edit Modul"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <ActionButtonDelete onClick={() => setItemToDelete(item)} title="Hapus Modul" />
        </div>
      ),
    },
  ];

  const Wrapper = hideContainer ? React.Fragment : AdminTableContainer;

  return (
    <Wrapper>
      {!hideContainer && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <AdminSearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Cari judul atau kategori modul asesmen..."
        />
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Modul</span>
        </button>
      </div>
      )}

      <AdminDataTable<KatalogAsesmenItem>
        columns={columns}
        data={filteredList}
        maxHeight="max-h-[515px]"
        keyExtractor={(item) => item.id}
        isLoading={isLoading}
        emptyMessage={
          searchQuery
            ? "Tidak ada modul asesmen yang cocok dengan pencarian."
            : "Belum ada modul asesmen di database."
        }
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 relative">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-bold text-gray-900 mb-4">
              {editingItem ? "Edit Modul Asesmen" : "Tambah Modul Asesmen"}
            </h3>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Judul Modul</label>
                <input
                  type="text"
                  required
                  value={formJudul}
                  onChange={(e) => setFormJudul(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#561269]"
                  placeholder="Contoh: OCEAN Big Five"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Kategori</label>
                <select
                  value={formKategori}
                  onChange={(e) => setFormKategori(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#561269]"
                >
                  {KATEGORI_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-gray-700">Deskripsi Singkat</label>
                  <span className="text-[11px] text-gray-400">{formDeskripsi.length}/75</span>
                </div>
                <textarea
                  required
                  rows={3}
                  maxLength={75}
                  value={formDeskripsi}
                  onChange={(e) => setFormDeskripsi(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#561269]"
                  placeholder="Deskripsi singkat modul asesmen (maks. 75 karakter)..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-[#561269] text-white text-xs font-bold hover:bg-[#430D53] disabled:opacity-60 cursor-pointer"
                >
                  {isSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminDeleteModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Modul Asesmen"
        itemName={itemToDelete?.judul || ""}
      />
    </Wrapper>
  );
}
