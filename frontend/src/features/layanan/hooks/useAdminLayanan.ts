"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { CATEGORIES } from "../data/layananData"
import {
  AdminLayananItem,
  getStoredLayanan,
  updateLayananById,
  deleteLayananById,
  saveStoredLayanan,
} from "../data/adminLayananData"
import { layananService } from "@/services/layanan.service"
import { formatRupiahStandard } from "../utils/layananHelpers"

export function useAdminLayanan() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const allowedCategories = ["01", "03", "04"]
  const adminCategories = CATEGORIES.filter((cat) => allowedCategories.includes(cat.id))

  const categoryParam = searchParams
    ? searchParams.get("category") || searchParams.get("kategori")
    : null
  const qParam = searchParams ? searchParams.get("q") || searchParams.get("search") : null

  const [activeCategory, setActiveCategory] = useState<string>(() => {
    if (categoryParam && allowedCategories.includes(categoryParam)) return categoryParam
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("empathika_admin_layanan_category")
      if (saved && allowedCategories.includes(saved)) return saved
    }
    return "01"
  })

  useEffect(() => {
    if (categoryParam && allowedCategories.includes(categoryParam)) {
      setActiveCategory(categoryParam)
      if (typeof window !== "undefined") {
        localStorage.setItem("empathika_admin_layanan_category", categoryParam)
      }
    } else if (typeof window !== "undefined") {
      const saved = localStorage.getItem("empathika_admin_layanan_category")
      if (saved && allowedCategories.includes(saved)) {
        setActiveCategory(saved)
        const params = new URLSearchParams(searchParams ? searchParams.toString() : "")
        params.set("category", saved)
        const qs = params.toString()
        router.replace((qs ? `/admin/layanan?${qs}` : "/admin/layanan") as any, { scroll: false })
      }
    }
  }, [categoryParam])

  const [searchQuery, setSearchQuery] = useState(qParam || "")
  const [layananList, setLayananList] = useState<AdminLayananItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isError, setIsError] = useState(false)

  const [selectedDetail, setSelectedDetail] = useState<AdminLayananItem | null>(null)
  const [itemToDelete, setItemToDelete] = useState<AdminLayananItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [expandedRowId, setExpandedRowId] = useState<string | number | null>(null)

  useEffect(() => {
    if (!toastMsg) return
    const timer = setTimeout(() => setToastMsg(null), 3500)
    return () => clearTimeout(timer)
  }, [toastMsg])

  const toggleExpand = (id: string | number) => {
    setExpandedRowId((prev) => (prev === id ? null : id))
  }

  const mapBackendLayananToAdmin = (item: any): AdminLayananItem => {
    let catId = "01"
    const cat = (item.kategori || "").toUpperCase()
    if (cat === "KONSULTASI") catId = "01"
    else if (cat === "WORKSHOP") catId = "03"
    else if (cat === "SEMINAR") catId = "04"
    else if (cat === "ASESMEN") catId = "05"

    const rawFotos = item.foto_kegiatan || (item.tarif_tenaga_ahli as any)?.foto_kegiatan
    const fotosList =
      Array.isArray(rawFotos) && rawFotos.length > 0
        ? rawFotos.filter(Boolean)
        : item.banner_url
        ? [item.banner_url]
        : undefined

    return {
      id: item.id,
      layanan: item.nama,
      kategoriId: catId,
      metode: item.metode || "Online/Offline",
      weekday: formatRupiahStandard(item.harga_weekday),
      weekend: formatRupiahStandard(item.harga_weekend),
      status: item.aktif ? "Aktif" : "Nonaktif",
      deskripsi: item.deskripsi || "",
      bannerUrl: item.banner_url || "",
      foto_kegiatan: fotosList,
      tarif_tenaga_ahli: item.tarif_tenaga_ahli || null,
      createdAt: item.createdAt || undefined,
      updatedAt: item.updatedAt || undefined,
    }
  }

  const handleCategoryChange = (catId: string) => {
    setActiveCategory(catId)
    if (typeof window !== "undefined") {
      localStorage.setItem("empathika_admin_layanan_category", catId)
    }
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "")
    params.set("category", catId)
    const qs = params.toString()
    router.replace((qs ? `/admin/layanan?${qs}` : "/admin/layanan") as any, { scroll: false })
  }

  const handleSearchChange = (query: string) => {
    setSearchQuery(query)
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "")
    if (!query.trim()) {
      params.delete("q")
    } else {
      params.set("q", query)
    }
    const qs = params.toString()
    router.replace((qs ? `/admin/layanan?${qs}` : "/admin/layanan") as any, { scroll: false })
  }

  const fetchLayanan = async () => {
    setIsLoading(true)
    setIsError(false)
    try {
      const res: any = await layananService.getAll()
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
      const mapped: AdminLayananItem[] = list
        .map(mapBackendLayananToAdmin)
        .filter((l: AdminLayananItem) => l.layanan.trim().toLowerCase() !== "pendidikan")
      setLayananList(mapped)
      saveStoredLayanan(mapped)
    } catch (err) {
      console.warn("Gagal memuat layanan dari server database:", err)
      const stored = getStoredLayanan().filter(
        (l: AdminLayananItem) => l.layanan.trim().toLowerCase() !== "pendidikan"
      )
      setLayananList(stored)
      setIsError(true)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("empathika_admin_layanan_data")
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter(
              (l: any) => String(l?.layanan || l?.nama || "").trim().toLowerCase() !== "pendidikan"
            )
            if (filtered.length !== parsed.length) {
              localStorage.setItem("empathika_admin_layanan_data", JSON.stringify(filtered))
            }
          }
        }
      } catch {}
    }
    fetchLayanan()
  }, [])

  const handleToggleStatus = async (item: AdminLayananItem) => {
    const newStatus: "Aktif" | "Nonaktif" = item.status === "Aktif" ? "Nonaktif" : "Aktif"
    const newAktif = newStatus === "Aktif"
    const nowIso = new Date().toISOString()

    setLayananList((prev) =>
      prev.map((l) => (String(l.id) === String(item.id) ? { ...l, status: newStatus, updatedAt: nowIso } : l))
    )
    updateLayananById(item.id, { status: newStatus, updatedAt: nowIso })

    try {
      await layananService.update(String(item.id), {
        status: newStatus,
        aktif: newAktif,
      })
      setToastMsg(`Status layanan "${item.layanan}" diubah menjadi ${newStatus}.`)
      setTimeout(() => setToastMsg(null), 3000)
    } catch (err: any) {
      console.warn("Gagal update status layanan ke server:", err)
      setToastMsg(`Status layanan "${item.layanan}" diubah menjadi ${newStatus}.`)
      setTimeout(() => setToastMsg(null), 3000)
    }
  }

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return
    setIsDeleting(true)
    try {
      try {
        await layananService.delete(String(itemToDelete.id))
      } catch (backendErr: any) {
        const msg = String(backendErr?.message || "").toLowerCase()
        const isNotFound =
          msg.includes("tidak ditemukan") ||
          msg.includes("not found") ||
          backendErr?.status === 404 ||
          backendErr?.statusCode === 404
        if (!isNotFound) {
          throw backendErr
        }
        console.warn("Item sudah tidak ada di backend, tetap menghapus dari state & local storage:", backendErr)
      }

      deleteLayananById(itemToDelete.id)
      setLayananList((prev) => prev.filter((l) => String(l.id) !== String(itemToDelete.id)))
      setToastMsg(`Layanan "${itemToDelete.layanan}" telah dihapus.`)
      setTimeout(() => setToastMsg(null), 3000)
      setItemToDelete(null)
    } catch (err: any) {
      alert(err?.message || "Gagal menghapus layanan dari server.")
    } finally {
      setIsDeleting(false)
    }
  }

  const filteredLayanan = useMemo(() => {
    return layananList.filter((item) => {
      if (item.kategoriId !== activeCategory) return false
      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase()
      return (
        item.layanan.toLowerCase().includes(q) ||
        item.metode.toLowerCase().includes(q) ||
        (item.deskripsi && item.deskripsi.toLowerCase().includes(q))
      )
    })
  }, [layananList, activeCategory, searchQuery])

  const formatPrice = (val: unknown, fallbackStr: string = "Rp 0") =>
    formatRupiahStandard(val, fallbackStr)

  const isKonsultasi = activeCategory === "01"
  const isPartnership = activeCategory === "03" || activeCategory === "04"

  return {
    router,
    adminCategories,
    activeCategory,
    searchQuery,
    layananList,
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
  }
}
