import { getBiroWebsiteUrl } from "@/lib/utils"
import { BiroAccountData } from "@/services/biro.service"
import { BiroKomunitas, StatusAktivasiBiro } from "../types"

/** Map data akun Biro dari backend ke format UI BiroKomunitas */
export function mapBiroAccountToKomunitas(item: BiroAccountData): BiroKomunitas {
  const biro = item.owned_biro?.[0]
  const isAktif = Boolean(item.accountAktif || item.aktif)

  let statusAktivasi: StatusAktivasiBiro = "Menunggu Aktivasi"
  if (isAktif) {
    statusAktivasi = "Aktif"
  } else if (biro?.status === "INACTIVE" || biro?.status === "SUSPENDED") {
    statusAktivasi = "Nonaktif"
  }

  return {
    id: biro?.id || item.id,
    nama: biro?.nama_biro || item.nama,
    slug: biro?.slug || "",
    logo: biro?.logoURI || undefined,
    deskripsi: biro?.deskripsi || "",
    warnaIdentitas: biro?.warna_tema || "#561269",
    emailAdmin: item.email,
    tanggalDibuat: item.createdAt?.split("T")[0] || new Date().toISOString().split("T")[0],
    statusAktivasi,
    telepon: biro?.no_telepon || item.no_telepon || undefined,
    alamat: biro?.alamat || undefined,
    websiteUrl: biro?.slug ? getBiroWebsiteUrl(biro.slug) : undefined,
    dashboardUrl: `/admin-biro`,
    aktivasiToken: item.tokenAktivasi || undefined,
    tokenExpiredAt: item.tokenExpiredAt || undefined,
    accountId: item.id,
    accountAktif: isAktif,
  }
}

export function generateBiroSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
}

export function getBiroActivationUrl(token: string): string {
  if (!token) return ""
  return typeof window !== "undefined"
    ? `${window.location.origin}/set-password?token=${token}`
    : `https://empathika.id/set-password?token=${token}`
}
