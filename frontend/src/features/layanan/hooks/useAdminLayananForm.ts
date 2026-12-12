"use client"

import React, { useState, useRef, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  addLayanan,
  getLayananById,
  updateLayananById,
  AdminLayananItem,
} from "../data/adminLayananData"
import { processAndUploadImage } from "@/lib/imageCompressor"
import { layananService } from "@/services/layanan.service"
import { psikotesService } from "@/services/psikotes.service"
import {
  mapCategoryToId,
  parseRupiahNumber,
  formatRupiahDisplay,
  cleanInputRaw,
} from "../utils/layananHelpers"

export function useAdminLayananForm(layananId?: string) {
  const isEditMode = Boolean(layananId)
  const router = useRouter()
  const searchParams = useSearchParams()
  const categoryParam = searchParams
    ? searchParams.get("category") || searchParams.get("kategori")
    : null

  const [item, setItem] = useState<AdminLayananItem | null>(null)
  const [loading, setLoading] = useState(isEditMode)

  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    if (categoryParam) return categoryParam
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("empathika_admin_layanan_category")
      if (saved) return saved
    }
    return "01"
  })
  const [namaLayanan, setNamaLayanan] = useState("")
  const [isOnline, setIsOnline] = useState(true)
  const [isOffline, setIsOffline] = useState(true)
  const [status, setStatus] = useState<"Aktif" | "Nonaktif">("Aktif")
  const [deskripsi, setDeskripsi] = useState("")
  const [hargaWeekday, setHargaWeekday] = useState("")
  const [hargaWeekend, setHargaWeekend] = useState("")

  const [hargaAsesmenOnline, setHargaAsesmenOnline] = useState("")
  const [selectedPaketPsikotesId, setSelectedPaketPsikotesId] = useState("")
  const [paketPsikotesOptions, setPaketPsikotesOptions] = useState<
    Array<{ id: string; judul: string; status?: string }>
  >([])

  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState(false)

  const [fotoKegiatan, setFotoKegiatan] = useState<(string | null)[]>([null, null, null])
  const [manfaatList, setManfaatList] = useState<string[]>([""])
  const slotFileInputRef0 = useRef<HTMLInputElement>(null)
  const slotFileInputRef1 = useRef<HTMLInputElement>(null)
  const slotFileInputRef2 = useRef<HTMLInputElement>(null)
  const slotFileInputRefs = [slotFileInputRef0, slotFileInputRef1, slotFileInputRef2]

  const [tarifPsikologWeekday, setTarifPsikologWeekday] = useState("")
  const [tarifPsikologWeekend, setTarifPsikologWeekend] = useState("")
  const [tarifKonselorWeekday, setTarifKonselorWeekday] = useState("")
  const [tarifKonselorWeekend, setTarifKonselorWeekend] = useState("")
  const [tarifPeerWeekday, setTarifPeerWeekday] = useState("")
  const [tarifPeerWeekend, setTarifPeerWeekend] = useState("")

  const fileInputRef = useRef<HTMLInputElement>(null)

  const isPartnership = selectedCategory === "03" || selectedCategory === "04"
  const isKonsultasi = selectedCategory === "01"

  useEffect(() => {
    if (selectedCategory !== "05") return
    psikotesService
      .getList({ status: "ALL", include_draft: true })
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : []
        const paid = raw.filter(
          (p: any) => String(p.jenis_akses || "").toUpperCase() === "BERBAYAR"
        )
        setPaketPsikotesOptions(
          paid.map((p: any) => ({
            id: String(p.id),
            judul: String(p.judul || "Paket Psikotes"),
            status: p.status,
          }))
        )
      })
      .catch(() => {})
  }, [selectedCategory])

  const handleSlotFileChange = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { url } = await processAndUploadImage(file, "layanan")
      setFotoKegiatan((prev) => {
        const next = [...prev]
        next[index] = url
        return next
      })
      if (index === 0) {
        setImagePreview(url)
      }
    } catch (err: any) {
      alert(err?.message || "Gagal memproses gambar")
    }
  }

  const handleSlotRemove = (index: number, e: React.MouseEvent) => {
    e.stopPropagation()
    setFotoKegiatan((prev) => {
      const next = [...prev]
      next[index] = null
      return next
    })
    if (slotFileInputRefs[index].current) {
      slotFileInputRefs[index].current!.value = ""
    }
    if (index === 0) {
      setImagePreview(null)
    }
  }

  const handleImageClick = () => {
    fileInputRef.current?.click()
  }

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { url } = await processAndUploadImage(file, "layanan")
      setImagePreview(url)
    } catch (err: any) {
      alert(err?.message || "Gagal memproses gambar")
    }
  }

  const handleRemoveImage = (e: React.MouseEvent) => {
    e.stopPropagation()
    setImagePreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const populateFields = (target: any) => {
    if (!target) return
    setItem(target)
    if (target.layanan || target.nama) {
      setNamaLayanan(target.layanan || target.nama)
    }
    const targetCat = target.kategoriId || mapCategoryToId(target.kategori) || categoryParam || "01"
    setSelectedCategory(targetCat)
    if (typeof window !== "undefined") {
      localStorage.setItem("empathika_admin_layanan_category", targetCat)
    }
    const m = target.metode || "Online/Offline"
    setIsOnline(m.toLowerCase().includes("online"))
    setIsOffline(m.toLowerCase().includes("offline"))
    setStatus(target.status || (target.aktif === false ? "Nonaktif" : "Aktif"))
    setDeskripsi(target.deskripsi || "")

    const cleanWk = cleanInputRaw(target.harga_weekday ?? target.weekday)
    const cleanWknd = cleanInputRaw(target.harga_weekend ?? target.weekend)
    setHargaWeekday(cleanWk)
    setHargaWeekend(cleanWknd)

    const banner = target.bannerUrl || target.banner_url || null
    setImagePreview(banner)

    const rawFoto = target.foto_kegiatan || (target.tarif_tenaga_ahli as any)?.foto_kegiatan
    if (Array.isArray(rawFoto) && rawFoto.length > 0) {
      setFotoKegiatan([rawFoto[0] || null, rawFoto[1] || null, rawFoto[2] || null])
      if (!banner && rawFoto[0]) setImagePreview(rawFoto[0])
    } else if (banner) {
      setFotoKegiatan([banner, null, null])
    }

    const rawManfaat = target.manfaat || (target.tarif_tenaga_ahli as any)?.manfaat
    if (Array.isArray(rawManfaat) && rawManfaat.length > 0) {
      const filtered = rawManfaat.filter((x: any) => typeof x === "string" && x.trim().length > 0)
      setManfaatList(filtered.length > 0 ? filtered : [""])
    } else {
      setManfaatList([""])
    }

    const t = target.tarif_tenaga_ahli
    if (t) {
      setTarifPsikologWeekday(t.psikolog && (t.psikolog.weekday || t.psikolog.weekend) ? cleanInputRaw(t.psikolog.weekday) : "")
      setTarifPsikologWeekend(t.psikolog && (t.psikolog.weekday || t.psikolog.weekend) ? cleanInputRaw(t.psikolog.weekend) : "")
      setTarifKonselorWeekday(t.konselor && (t.konselor.weekday || t.konselor.weekend) ? cleanInputRaw(t.konselor.weekday) : "")
      setTarifKonselorWeekend(t.konselor && (t.konselor.weekday || t.konselor.weekend) ? cleanInputRaw(t.konselor.weekend) : "")
      setTarifPeerWeekday(t.peer && (t.peer.weekday || t.peer.weekend) ? cleanInputRaw(t.peer.weekday) : "")
      setTarifPeerWeekend(t.peer && (t.peer.weekday || t.peer.weekend) ? cleanInputRaw(t.peer.weekend) : "")

      const rawOnline = (t as any)?.asesmen?.online ?? (t as any)?.online
      const rawOfflineWk = (t as any)?.asesmen?.offline?.weekday ?? (t as any)?.offline?.weekday
      const rawOfflineWknd = (t as any)?.asesmen?.offline?.weekend ?? (t as any)?.offline?.weekend
      const savedPaketId = (t as any)?.id_paket_psikotes || (t as any)?.asesmen?.id_paket_psikotes || ""
      setSelectedPaketPsikotesId(savedPaketId ? String(savedPaketId) : "")

      if (rawOnline) {
        setHargaAsesmenOnline(cleanInputRaw(rawOnline))
      } else if ((target.metode || "").toLowerCase().includes("online") && !(target.metode || "").toLowerCase().includes("offline")) {
        setHargaAsesmenOnline(cleanWk)
      }

      if (rawOfflineWk) setHargaWeekday(cleanInputRaw(rawOfflineWk))
      if (rawOfflineWknd) setHargaWeekend(cleanInputRaw(rawOfflineWknd))
    } else {
      setTarifPsikologWeekday(cleanWk)
      setTarifPsikologWeekend(cleanWknd)
      if ((target.metode || "").toLowerCase().includes("online") && !(target.metode || "").toLowerCase().includes("offline")) {
        setHargaAsesmenOnline(cleanWk)
      }
    }
  }

  useEffect(() => {
    if (!layananId) return
    let isMounted = true

    const loadData = async () => {
      let foundData = false

      if (typeof window !== "undefined") {
        try {
          const cachedRaw = sessionStorage.getItem("empathika_edit_item")
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw)
            if (String(cached.id) === String(layananId)) {
              populateFields(cached)
              foundData = true
              setLoading(false)
            }
          }
        } catch {}
      }

      if (!foundData) {
        const existing = getLayananById(layananId)
        if (existing && isMounted) {
          populateFields(existing)
          foundData = true
          setLoading(false)
        }
      }

      try {
        const res: any = await layananService.getById(layananId)
        const beData = res?.data || res
        if (beData && isMounted && (beData.id || beData.nama)) {
          populateFields(beData)
          foundData = true
        }
      } catch {
        try {
          const allRes: any = await layananService.getAll()
          const allList = Array.isArray(allRes?.data) ? allRes.data : Array.isArray(allRes) ? allRes : []
          const found = allList.find((x: any) => String(x.id) === String(layananId))
          if (found && isMounted) {
            populateFields(found)
            foundData = true
          }
        } catch {}
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadData()
    return () => {
      isMounted = false
    }
  }, [layananId])

  const getBackRoute = () =>
    selectedCategory === "05" ? "/admin/psikotes?tab=paket" : `/admin/layanan?category=${selectedCategory}`

  const handleBack = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("empathika_admin_layanan_category", selectedCategory)
      if (isEditMode) sessionStorage.removeItem("empathika_edit_item")
    }
    router.push(getBackRoute())
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!namaLayanan.trim()) {
      alert("Nama layanan wajib diisi.")
      return
    }

    if (!isPartnership && !isOnline && !isOffline) {
      alert("Pilih minimal satu metode pelaksanaan (Online atau Offline).")
      return
    }

    const computedMetode = isPartnership
      ? "-"
      : isOnline && isOffline
        ? "Online/Offline"
        : isOnline
          ? "Online"
          : "Offline"

    if (selectedCategory === "05") {
      const onlineVal = parseRupiahNumber(hargaAsesmenOnline)
      const offlineWk = parseRupiahNumber(hargaWeekday)
      const offlineWknd = parseRupiahNumber(hargaWeekend)

      if (isOnline && onlineVal === 0) {
        alert("Metode Online dipilih, silakan masukkan Tarif Online (Pengerjaan Psikotes).")
        return
      }
      if (isOffline && offlineWk === 0 && offlineWknd === 0) {
        alert("Metode Offline dipilih, silakan masukkan minimal salah satu Tarif Offline (Weekday atau Weekend).")
        return
      }
    }

    let tarifTenagaAhli: any = null
    let activeExpert: { weekday: number; weekend: number } | null = null

    if (isKonsultasi) {
      const psiWd = parseRupiahNumber(tarifPsikologWeekday)
      const psiWk = parseRupiahNumber(tarifPsikologWeekend)
      const konWd = parseRupiahNumber(tarifKonselorWeekday)
      const konWk = parseRupiahNumber(tarifKonselorWeekend)
      const peerWd = parseRupiahNumber(tarifPeerWeekday)
      const peerWk = parseRupiahNumber(tarifPeerWeekend)

      const hasPsikolog = psiWd > 0 || psiWk > 0
      const hasKonselor = konWd > 0 || konWk > 0
      const hasPeer = peerWd > 0 || peerWk > 0

      if (!hasPsikolog && !hasKonselor && !hasPeer) {
        alert("Layanan konsultasi wajib diisi tarifnya minimal untuk satu kualifikasi tenaga ahli (Psikolog, Konselor, atau Peer Konselor).")
        return
      }

      tarifTenagaAhli = {}
      if (hasPsikolog) {
        tarifTenagaAhli.psikolog = { weekday: psiWd, weekend: psiWk }
        if (!activeExpert) activeExpert = tarifTenagaAhli.psikolog
      }
      if (hasKonselor) {
        tarifTenagaAhli.konselor = { weekday: konWd, weekend: konWk }
        if (!activeExpert) activeExpert = tarifTenagaAhli.konselor
      }
      if (hasPeer) {
        tarifTenagaAhli.peer = { weekday: peerWd, weekend: peerWk }
        if (!activeExpert) activeExpert = tarifTenagaAhli.peer
      }
    } else if (selectedCategory === "05") {
      const onlineVal = parseRupiahNumber(hargaAsesmenOnline)
      const offlineWk = parseRupiahNumber(hargaWeekday)
      const offlineWknd = parseRupiahNumber(hargaWeekend)

      tarifTenagaAhli = {
        id_paket_psikotes: isOnline && selectedPaketPsikotesId ? selectedPaketPsikotesId : null,
        asesmen: {
          id_paket_psikotes: isOnline && selectedPaketPsikotesId ? selectedPaketPsikotesId : null,
          online: isOnline ? onlineVal : null,
          offline: isOffline ? { weekday: offlineWk, weekend: offlineWknd || offlineWk } : null,
        },
        online: isOnline ? onlineVal : null,
        offline: isOffline ? { weekday: offlineWk, weekend: offlineWknd || offlineWk } : null,
      }
    }

    const finalWeekday = isKonsultasi
      ? String(activeExpert?.weekday || "0")
      : isPartnership
        ? "0"
        : selectedCategory === "05"
          ? isOffline
            ? String(parseRupiahNumber(hargaWeekday) || (isOnline ? parseRupiahNumber(hargaAsesmenOnline) : 0))
            : String(parseRupiahNumber(hargaAsesmenOnline) || 0)
          : hargaWeekday

    const finalWeekend = isKonsultasi
      ? String(activeExpert?.weekend || "0")
      : isPartnership
        ? "0"
        : selectedCategory === "05"
          ? isOffline
            ? String(parseRupiahNumber(hargaWeekend) || parseRupiahNumber(hargaWeekday) || (isOnline ? parseRupiahNumber(hargaAsesmenOnline) : 0))
            : String(parseRupiahNumber(hargaAsesmenOnline) || 0)
          : hargaWeekend

    const validFotos = fotoKegiatan.filter((f): f is string => typeof f === "string" && f.trim().length > 0)
    const validManfaat = manfaatList.map((m) => m.trim()).filter((m) => m.length > 0)
    const finalBanner = isPartnership
      ? fotoKegiatan[0] || validFotos[0] || imagePreview || ""
      : imagePreview || ""

    const finalTarifTenagaAhli = isPartnership
      ? {
          ...(tarifTenagaAhli && typeof tarifTenagaAhli === "object" ? tarifTenagaAhli : {}),
          ...(validFotos.length > 0 ? { foto_kegiatan: validFotos } : {}),
          ...(validManfaat.length > 0 ? { manfaat: validManfaat } : {}),
        }
      : tarifTenagaAhli

    const bePayload = {
      nama: namaLayanan.trim(),
      kategori: selectedCategory,
      metode: computedMetode,
      harga_weekday: parseRupiahNumber(finalWeekday),
      harga_weekend: parseRupiahNumber(finalWeekend),
      tarif_tenaga_ahli: finalTarifTenagaAhli,
      deskripsi: deskripsi.trim(),
      banner_url: finalBanner || null,
      foto_kegiatan: isPartnership && validFotos.length > 0 ? validFotos : undefined,
      manfaat: isPartnership && validManfaat.length > 0 ? validManfaat : undefined,
      aktif: status === "Aktif",
    }

    if (isEditMode && layananId) {
      const ok = updateLayananById(layananId, {
        layanan: namaLayanan.trim(),
        kategoriId: selectedCategory,
        metode: computedMetode,
        status,
        deskripsi: deskripsi.trim(),
        weekday: isPartnership ? "Kemitraan" : formatRupiahDisplay(finalWeekday),
        weekend: isPartnership ? "Kemitraan" : formatRupiahDisplay(finalWeekend),
        tarif_tenaga_ahli: finalTarifTenagaAhli,
        bannerUrl: finalBanner,
        foto_kegiatan: isPartnership && validFotos.length > 0 ? validFotos : undefined,
        manfaat: isPartnership && validManfaat.length > 0 ? validManfaat : undefined,
      })

      let beSuccess = false
      try {
        await layananService.update(layananId, bePayload)
        beSuccess = true
      } catch (err) {
        console.warn("Sync update layanan backend:", err)
      }

      if (ok || beSuccess) {
        setSuccessMsg(true)
        setTimeout(() => {
          if (typeof window !== "undefined") {
            localStorage.setItem("empathika_admin_layanan_category", selectedCategory)
            sessionStorage.removeItem("empathika_edit_item")
            window.dispatchEvent(new Event("layanan_updated"))
          }
          router.push(getBackRoute())
        }, 1000)
      } else {
        alert("Gagal memperbarui layanan.")
      }
      return
    }

    addLayanan({
      layanan: namaLayanan.trim(),
      kategoriId: selectedCategory,
      metode: computedMetode,
      weekday: isPartnership ? "Kemitraan" : formatRupiahDisplay(finalWeekday),
      weekend: isPartnership ? "Kemitraan" : formatRupiahDisplay(finalWeekend),
      tarif_tenaga_ahli: finalTarifTenagaAhli,
      status,
      deskripsi: deskripsi.trim(),
      bannerUrl: finalBanner,
      foto_kegiatan: isPartnership && validFotos.length > 0 ? validFotos : undefined,
      manfaat: isPartnership && validManfaat.length > 0 ? validManfaat : undefined,
    })

    layananService.create(bePayload).catch((err: any) => {
      console.warn("Gagal sinkronisasi layanan ke backend:", err?.message)
    })

    setSuccessMsg(true)
    setTimeout(() => {
      if (typeof window !== "undefined") {
        localStorage.setItem("empathika_admin_layanan_category", selectedCategory)
        window.dispatchEvent(new Event("layanan_updated"))
      }
      router.push(getBackRoute())
    }, 1200)
  }

  return {
    isEditMode,
    item,
    loading,
    selectedCategory,
    setSelectedCategory,
    namaLayanan,
    setNamaLayanan,
    isOnline,
    setIsOnline,
    isOffline,
    setIsOffline,
    status,
    setStatus,
    deskripsi,
    setDeskripsi,
    hargaWeekday,
    setHargaWeekday,
    hargaWeekend,
    setHargaWeekend,
    hargaAsesmenOnline,
    setHargaAsesmenOnline,
    selectedPaketPsikotesId,
    setSelectedPaketPsikotesId,
    paketPsikotesOptions,
    imagePreview,
    successMsg,
    fotoKegiatan,
    manfaatList,
    setManfaatList,
    slotFileInputRefs,
    tarifPsikologWeekday,
    setTarifPsikologWeekday,
    tarifPsikologWeekend,
    setTarifPsikologWeekend,
    tarifKonselorWeekday,
    setTarifKonselorWeekday,
    tarifKonselorWeekend,
    setTarifKonselorWeekend,
    tarifPeerWeekday,
    setTarifPeerWeekday,
    tarifPeerWeekend,
    setTarifPeerWeekend,
    fileInputRef,
    isPartnership,
    isKonsultasi,
    getBackRoute,
    handleBack,
    handleSlotFileChange,
    handleSlotRemove,
    handleImageClick,
    handleImageChange,
    handleRemoveImage,
    handleSubmit,
  }
}
