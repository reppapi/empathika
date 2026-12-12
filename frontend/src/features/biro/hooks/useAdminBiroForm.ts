"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { BiroKomunitas, StatusAktivasiBiro } from "../types"
import { LOCAL_STORAGE_KEY_BIRO } from "../data/initialData"
import { biroAdminService, BiroAccountData } from "@/services/biro.service"
import { processAndUploadImage } from "@/lib/imageCompressor"
import { getBiroWebsiteUrl } from "@/lib/utils"
import {
  formatExpiryDisplay,
  formatRemainingTime,
  isLinkStillValid,
  toIsoExpiry,
} from "@/lib/activation"
import { generateBiroSlug, getBiroActivationUrl } from "../utils/biroHelpers"

export function useAdminBiroForm(biroId?: string) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isEditMode = Boolean(biroId)
  const [loading, setLoading] = useState(isEditMode)
  const [notFound, setNotFound] = useState(false)

  const [nama, setNama] = useState("")
  const [slug, setSlug] = useState("")
  const [logo, setLogo] = useState<string>("")
  const [deskripsi, setDeskripsi] = useState("")
  const [warnaIdentitas, setWarnaIdentitas] = useState("#561269")
  const [emailAdmin, setEmailAdmin] = useState("")
  const [telepon, setTelepon] = useState("")
  const [alamat, setAlamat] = useState("")
  const [statusAktivasi, setStatusAktivasi] = useState<StatusAktivasiBiro>("Menunggu Aktivasi")

  // State Aktivasi & Token BE
  const [realAccountId, setRealAccountId] = useState<string>("")
  const [accountAktif, setAccountAktif] = useState(false)
  const [aktivasiToken, setAktivasiToken] = useState<string>("")
  const [tokenExpiredAt, setTokenExpiredAt] = useState<string>("")
  const [isCopied, setIsCopied] = useState(false)
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false)
  const [submittedBiro, setSubmittedBiro] = useState<BiroKomunitas | null>(null)

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false)

  const currentActivationUrl = aktivasiToken ? getBiroActivationUrl(aktivasiToken) : ""

  // State Pop-up Peringatan Link Masih Berlaku
  const [warningOpen, setWarningOpen] = useState(false)
  const [warningMessage, setWarningMessage] = useState("")
  const [warningExpiry, setWarningExpiry] = useState<string | undefined>()
  const [warningRemaining, setWarningRemaining] = useState<string | undefined>()
  const [nowTick, setNowTick] = useState(() => Date.now())

  const expiryIso = toIsoExpiry(tokenExpiredAt)
  const linkActive = Boolean(aktivasiToken && isLinkStillValid(expiryIso))
  const remainingMs = expiryIso ? new Date(expiryIso).getTime() - nowTick : 0
  const remainingText = linkActive ? formatRemainingTime(remainingMs) : ""

  useEffect(() => {
    if (!linkActive) return
    const timer = setInterval(() => {
      setNowTick(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [linkActive, expiryIso])

  const handleGenerateToken = () => {
    const newToken = `act_${Math.random().toString(36).substring(2, 9)}${Date.now().toString(36)}`
    const newExpiry = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
    setAktivasiToken(newToken)
    setTokenExpiredAt(newExpiry)
    setIsCopied(false)
    return newToken
  }

  const handleRegenerateToken = () => {
    if (linkActive) {
      const expFormatted = expiryIso ? formatExpiryDisplay(expiryIso) : undefined
      setWarningMessage(
        `Link aktivasi saat ini masih aktif dan berlaku hingga ${expFormatted || "3 hari"}. ` +
          `Generate ulang baru diizinkan setelah masa berlaku habis.`
      )
      setWarningExpiry(expFormatted)
      setWarningRemaining(remainingText)
      setWarningOpen(true)
      return
    }
    handleGenerateToken()
  }

  const handleCopyLink = () => {
    if (!currentActivationUrl) return
    navigator.clipboard.writeText(currentActivationUrl)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 2000)
  }

  const handleKirimWA = (targetBiro?: BiroKomunitas | null) => {
    const targetNama = targetBiro?.nama || nama || "Biro Mitra"
    const targetTelepon = targetBiro?.telepon || telepon || ""
    const activeToken = targetBiro?.aktivasiToken || aktivasiToken
    const finalActivationUrl = activeToken ? getBiroActivationUrl(activeToken) : ""

    const rawPhone = targetTelepon.trim().replace(/[^0-9]/g, "")
    const waNumber = rawPhone
      ? rawPhone.startsWith("0")
        ? "62" + rawPhone.slice(1)
        : rawPhone.startsWith("62")
        ? rawPhone
        : "62" + rawPhone
      : ""

    const namaText = targetNama.trim() || "Biro Mitra"
    const pesan =
      `Halo *${namaText}*, selamat bergabung di ekosistem Empathika! 🌿\n\n` +
      `Biro/Komunitas Anda telah berhasil didaftarkan di platform kami. ` +
      `Silakan klik tautan resmi di bawah ini untuk mengaktifkan akun dan mengatur kata sandi admin biro Anda:\n\n` +
      `🔗 ${finalActivationUrl}\n\n` +
      `Catatan: Tautan aktivasi ini berlaku selama 3 hari demi keamanan akun Anda. Jangan bagikan tautan ini ke siapa pun.\n\n` +
      `Salam hangat,\n*Tim Empathika*`

    const waUrl = waNumber
      ? `https://wa.me/${waNumber}?text=${encodeURIComponent(pesan)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(pesan)}`

    window.open(waUrl, "_blank")
  }

  // Load existing data jika dalam mode edit (dari BE, fallback localStorage)
  useEffect(() => {
    if (!biroId) return

    let isMounted = true
    setLoading(true)

    const loadData = async () => {
      let beAccount: BiroAccountData | null = null
      let fetchErrorMsg: string | null = null

      try {
        const res = await biroAdminService.getById(biroId)
        if (res?.data) {
          beAccount = res.data
        }
      } catch (err: any) {
        console.warn("Gagal mengambil detail biro dari BE:", err)
        fetchErrorMsg = err?.response?.data?.message || err?.message || null
      }

      if (!beAccount) {
        try {
          const listRes = await biroAdminService.getList()
          if (listRes?.data && Array.isArray(listRes.data)) {
            const found = listRes.data.find(
              (acc) =>
                acc.id === biroId ||
                acc.owned_biro?.some((b) => b.id === biroId || b.slug === biroId)
            )
            if (found) beAccount = found
          }
        } catch (listErr: any) {
          if (!fetchErrorMsg) {
            fetchErrorMsg = listErr?.response?.data?.message || listErr?.message || null
          }
        }
      }

      if (!isMounted) return

      if (beAccount) {
        const biroProfile = beAccount.owned_biro?.[0]
        setRealAccountId(beAccount.id)
        setNama(biroProfile?.nama_biro || beAccount.nama || "")
        setSlug(biroProfile?.slug || "")
        setLogo(biroProfile?.logoURI || "")
        setDeskripsi(biroProfile?.deskripsi || "")
        setWarnaIdentitas(biroProfile?.warna_tema || "#561269")
        setEmailAdmin(beAccount.email || "")
        setTelepon(biroProfile?.no_telepon || beAccount.no_telepon || "")
        setAlamat(biroProfile?.alamat || "")

        const isAktif = Boolean(beAccount.accountAktif || beAccount.aktif)
        setAccountAktif(isAktif)
        setStatusAktivasi(isAktif ? "Aktif" : "Menunggu Aktivasi")

        if (beAccount.tokenAktivasi) setAktivasiToken(beAccount.tokenAktivasi)
        if (beAccount.tokenExpiredAt) setTokenExpiredAt(toIsoExpiry(beAccount.tokenExpiredAt) || "")
        setIsSlugManuallyEdited(true)
        setLoading(false)
        return
      }

      setNotFound(true)
      if (fetchErrorMsg) {
        setErrors((prev) => ({ ...prev, submit: `Gagal memuat data biro dari server: ${fetchErrorMsg}` }))
      }
      setLoading(false)
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [biroId])

  const handleNamaChange = (val: string) => {
    setNama(val)
    if (!isSlugManuallyEdited) {
      setSlug(generateBiroSlug(val))
    }
    if (errors.nama) setErrors((prev) => ({ ...prev, nama: "" }))
  }

  const handleSlugChange = (val: string) => {
    setIsSlugManuallyEdited(true)
    setSlug(generateBiroSlug(val))
    if (errors.slug) setErrors((prev) => ({ ...prev, slug: "" }))
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"]
    if (!validTypes.includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        logo: "Format logo harus berupa file gambar (JPG, PNG, WEBP, atau SVG)",
      }))
      return
    }

    if (file.size > 30 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        logo: "Ukuran file logo maksimal 30 MB",
      }))
      return
    }

    setErrors((prev) => {
      const next = { ...prev }
      delete next.logo
      return next
    })

    try {
      const { url } = await processAndUploadImage(file, "biro")
      setLogo(url)
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        logo: err?.message || "Gagal memproses gambar logo",
      }))
    }
  }

  const validate = () => {
    const errs: Record<string, string> = {}

    if (!nama.trim()) {
      errs.nama = "Nama biro atau komunitas wajib diisi"
    } else if (nama.trim().length < 3) {
      errs.nama = "Nama biro minimal 3 karakter"
    }

    const cleanedSlug = slug.trim()
    if (!cleanedSlug) {
      errs.slug = "Slug/URL subdomain wajib diisi"
    } else if (!/^[a-z0-9-]+$/.test(cleanedSlug)) {
      errs.slug = "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (-)"
    }

    if (!deskripsi.trim()) {
      errs.deskripsi = "Deskripsi biro wajib diisi"
    }

    if (!warnaIdentitas.trim()) {
      errs.warnaIdentitas = "Kode warna identitas wajib dipilih"
    } else if (!/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(warnaIdentitas.trim())) {
      errs.warnaIdentitas = "Format kode warna tidak valid (contoh: #561269)"
    }

    if (!emailAdmin.trim()) {
      errs.emailAdmin = "Email admin biro wajib diisi"
    } else {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailPattern.test(emailAdmin.trim())) {
        errs.emailAdmin = "Format email tidak valid (contoh: admin@biro.org)"
      }
    }

    if (!telepon.trim()) {
      errs.telepon = "Nomor telepon / hotline wajib diisi"
    }

    if (!alamat.trim()) {
      errs.alamat = "Alamat kantor / komunitas wajib diisi"
    }

    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      setTimeout(() => {
        const firstErrorEl = document.querySelector("[data-has-error='true']")
        if (firstErrorEl) {
          firstErrorEl.scrollIntoView({ behavior: "smooth", block: "center" })
        }
      }, 50)
      return false
    }
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)

    try {
      const finalSlug = slug.trim() || generateBiroSlug(nama)
      const targetAccountId = realAccountId || biroId || ""

      if (isEditMode && targetAccountId) {
        await biroAdminService.updateBiro(targetAccountId, {
          nama: nama.trim(),
          slug: finalSlug,
          email: emailAdmin.trim(),
          noTelepon: telepon.trim() || null,
          alamat: alamat.trim() || null,
          deskripsi: deskripsi.trim() || null,
          warnaIdentitas: warnaIdentitas.trim().toUpperCase() || null,
          logoURI: logo || null,
          status: statusAktivasi === "Aktif" ? "ACTIVE" : statusAktivasi === "Nonaktif" ? "INACTIVE" : "PENDING",
        })

        const resultBiro: BiroKomunitas = {
          id: targetAccountId,
          accountId: targetAccountId,
          nama: nama.trim(),
          slug: finalSlug,
          logo: logo || undefined,
          deskripsi: deskripsi.trim(),
          warnaIdentitas: warnaIdentitas.trim().toUpperCase(),
          emailAdmin: emailAdmin.trim(),
          telepon: telepon.trim(),
          alamat: alamat.trim(),
          tanggalDibuat: new Date().toISOString().split("T")[0],
          statusAktivasi,
          accountAktif,
          websiteUrl: getBiroWebsiteUrl(finalSlug),
          dashboardUrl: `/admin-biro`,
          aktivasiToken: aktivasiToken || undefined,
          tokenExpiredAt: tokenExpiredAt || undefined,
        }

        try {
          const saved = localStorage.getItem(LOCAL_STORAGE_KEY_BIRO)
          if (saved) {
            const list: BiroKomunitas[] = JSON.parse(saved)
            const updatedList = list.map((b) =>
              b.id === targetAccountId || b.accountId === targetAccountId ? resultBiro : b
            )
            localStorage.setItem(LOCAL_STORAGE_KEY_BIRO, JSON.stringify(updatedList))
          }

          if (telepon.trim()) {
            const rawSaved = localStorage.getItem("empathika_admin_profile")
            const adminProf = rawSaved ? JSON.parse(rawSaved) : {}
            localStorage.setItem(
              "empathika_admin_profile",
              JSON.stringify({
                ...adminProf,
                noTelepon: telepon.trim(),
                no_telepon: telepon.trim(),
              })
            )
          }
        } catch {}

        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("empathika_admin_profile_updated"))
        }

        setSubmittedBiro(resultBiro)
        setIsSuccessModalOpen(true)
      } else {
        const res = await biroAdminService.createBiro({
          nama: nama.trim(),
          slug: finalSlug,
          email: emailAdmin.trim(),
          noTelepon: telepon.trim() || undefined,
          alamat: alamat.trim() || undefined,
          deskripsi: deskripsi.trim() || undefined,
          warnaIdentitas: warnaIdentitas.trim().toUpperCase() || undefined,
          logoURI: logo || undefined,
          tokenAktivasi: aktivasiToken || undefined,
          tokenExpiredAt: tokenExpiredAt || undefined,
        })

        const createdAccount = res?.data
        const createdToken = createdAccount?.tokenAktivasi || ""
        const createdExp = createdAccount?.tokenExpiredAt ? toIsoExpiry(createdAccount.tokenExpiredAt) || "" : ""
        const createdAccId = createdAccount?.id || ""

        if (createdToken) setAktivasiToken(createdToken)
        if (createdExp) setTokenExpiredAt(createdExp)
        if (createdAccId) setRealAccountId(createdAccId)

        const newBiro: BiroKomunitas = {
          id: createdAccId || `biro-${Date.now().toString().slice(-4)}`,
          accountId: createdAccId,
          nama: nama.trim(),
          slug: finalSlug,
          logo: logo || undefined,
          deskripsi: deskripsi.trim(),
          warnaIdentitas: warnaIdentitas.trim().toUpperCase(),
          emailAdmin: emailAdmin.trim(),
          telepon: telepon.trim(),
          alamat: alamat.trim(),
          tanggalDibuat: new Date().toISOString().split("T")[0],
          statusAktivasi: "Menunggu Aktivasi",
          accountAktif: false,
          websiteUrl: getBiroWebsiteUrl(finalSlug),
          dashboardUrl: `/admin-biro`,
          aktivasiToken: createdToken || undefined,
          tokenExpiredAt: createdExp || undefined,
        }

        setSubmittedBiro(newBiro)
        setIsSuccessModalOpen(true)
      }
    } catch (err: any) {
      console.error("Gagal menyimpan biro:", err)
      const errorMsg =
        err?.response?.data?.message || err?.message || "Terjadi kesalahan saat menyimpan data biro."
      setErrors((prev) => ({ ...prev, submit: errorMsg }))
      setTimeout(() => {
        const submitErrorEl = document.getElementById("submit-error-banner")
        if (submitErrorEl) {
          submitErrorEl.scrollIntoView({ behavior: "smooth", block: "center" })
        }
      }, 50)
    } finally {
      setIsSubmitting(false)
    }
  }

  return {
    router,
    fileInputRef,
    isEditMode,
    loading,
    notFound,
    nama,
    slug,
    logo,
    setLogo,
    deskripsi,
    setDeskripsi,
    warnaIdentitas,
    setWarnaIdentitas,
    emailAdmin,
    setEmailAdmin,
    telepon,
    setTelepon,
    alamat,
    setAlamat,
    statusAktivasi,
    setStatusAktivasi,
    realAccountId,
    accountAktif,
    setAccountAktif,
    aktivasiToken,
    setAktivasiToken,
    tokenExpiredAt,
    setTokenExpiredAt,
    isCopied,
    setIsCopied,
    isSuccessModalOpen,
    setIsSuccessModalOpen,
    submittedBiro,
    errors,
    setErrors,
    isSubmitting,
    currentActivationUrl,
    warningOpen,
    setWarningOpen,
    warningMessage,
    warningExpiry,
    warningRemaining,
    expiryIso,
    linkActive,
    remainingText,
    handleGenerateToken,
    handleRegenerateToken,
    handleCopyLink,
    handleKirimWA,
    handleNamaChange,
    handleSlugChange,
    handleFileChange,
    handleSubmit,
  }
}
