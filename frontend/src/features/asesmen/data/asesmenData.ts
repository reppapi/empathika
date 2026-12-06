export interface AsesmenPackage {
  id: string
  title: string
  shortTitle: string
  subtitle: string
  tagline: string
  description: string
  image: string
  badgeColor: string
  weekday: string
  weekend: string
  onlinePrice: string
  duration: string
  questions: string
  targetAudience: string
  onlineBenefits: string[]
  offlineBenefits: string[]
  guidelines: string[]
  offlineGuidelines: string[]
}

// Data murni dibangun secara dinamis dari database layanan backend
export const ASESMEN_PACKAGES: AsesmenPackage[] = []

export const UNIVERSAL_ASESMEN_ONLINE_BENEFITS: string[] = [
  "Laporan Hasil Asesmen Digital (PDF) Terverifikasi",
  "Review & Rekomendasi Personal oleh Psikolog Profesional",
  "Analisis Profil, Potensi, & Kecenderungan Psikologis",
  "Pengerjaan Fleksibel secara Daring dari Mana Saja",
]

export const UNIVERSAL_ASESMEN_OFFLINE_BENEFITS: string[] = [
  "Sesi Tatap Muka Langsung di Ruang Konseling Klinik",
  "Pemeriksaan Psikometri Terstandar oleh Tim Profesional",
  "Wawancara & Observasi Klinis Langsung Bersama Asesor",
  "Laporan Hasil Evaluasi & Arahan Tindak Lanjut",
]

export const UNIVERSAL_ASESMEN_ONLINE_GUIDELINES: string[] = [
  "Pastikan perangkat dan koneksi internet stabil selama proses pengerjaan berlangsung.",
  "Kerjakan di tempat yang tenang tanpa gangguan agar hasil lebih akurat.",
  "Jawablah setiap pernyataan secara jujur dan spontan sesuai kondisi diri Anda saat ini.",
  "Selesaikan asesmen dalam satu sesi dan seluruh hasil dijamin kerahasiaannya sesuai Kode Etik Psikologi.",
]

export const UNIVERSAL_ASESMEN_OFFLINE_GUIDELINES: string[] = [
  "Hadir di klinik maksimal 15 menit sebelum sesi dimulai untuk proses registrasi ulang.",
  "Membawa kartu identitas diri yang masih berlaku (KTP / Kartu Pelajar / Mahasiswa).",
  "Pastikan kondisi fisik cukup istirahat agar proses asesmen berjalan optimal.",
  "Pemilihan tanggal dan jam sesi dilakukan pada halaman penjadwalan berikutnya.",
]

/**
 * Membangun objek AsesmenPackage murni dari record layanan database backend
 */
export function buildAsesmenPackageFromLayanan(item: any): AsesmenPackage {
  const id = String(item?.id || "")
  const title = (item?.nama || item?.layanan || "Layanan Asesmen").trim()
  const desc = (item?.deskripsi || "").trim()
  const lines = desc.split("\n").map((l: string) => l.trim()).filter(Boolean)
  const subtitle = lines[0] || ""
  const tagline = lines.length > 1 ? lines[1] : title

  const image =
    item?.banner_url ||
    item?.bannerUrl ||
    (Array.isArray(item?.foto_kegiatan) && item.foto_kegiatan[0]) ||
    (Array.isArray(item?.tarif_tenaga_ahli?.foto_kegiatan) && item.tarif_tenaga_ahli.foto_kegiatan[0]) ||
    ""

  const t = item?.tarif_tenaga_ahli || {}

  const rawOnline =
    item?.tarif_asesmen?.online ??
    item?.harga_online ??
    t?.asesmen?.online ??
    t?.online
  const onlineNum =
    (Number(rawOnline) > 0 ? Number(rawOnline) : Number(item?.harga_weekday ?? 0)) || 0

  const offlineWkNum = Number(
    item?.tarif_asesmen?.offline_weekday ??
    t?.asesmen?.offline?.weekday ??
    t?.offline?.weekday ??
    item?.harga_weekday ??
    0
  ) || 0

  const offlineWkndNum = Number(
    item?.tarif_asesmen?.offline_weekend ??
    t?.asesmen?.offline?.weekend ??
    t?.offline?.weekend ??
    item?.harga_weekend ??
    0
  ) || 0

  const formatRp = (num: number) => `Rp ${num.toLocaleString("id-ID")}`

  const customDuration = item?.durasi || t?.durasi || t?.asesmen?.durasi
  const customQuestions = item?.cakupan || t?.cakupan || t?.questions || t?.asesmen?.cakupan
  const customTarget = item?.sasaran || t?.sasaran || t?.target_audience || t?.asesmen?.sasaran

  return {
    id,
    title,
    shortTitle: title,
    subtitle,
    tagline,
    description: desc || subtitle,
    image,
    badgeColor: "bg-purple-100 text-[#561269] border-purple-200",
    weekday: formatRp(offlineWkNum),
    weekend: formatRp(offlineWkndNum),
    onlinePrice: formatRp(onlineNum),
    duration: customDuration ? String(customDuration).trim() : "",
    questions: customQuestions ? String(customQuestions).trim() : "",
    targetAudience: customTarget ? String(customTarget).trim() : "",
    onlineBenefits: UNIVERSAL_ASESMEN_ONLINE_BENEFITS,
    offlineBenefits: UNIVERSAL_ASESMEN_OFFLINE_BENEFITS,
    guidelines: UNIVERSAL_ASESMEN_ONLINE_GUIDELINES,
    offlineGuidelines: UNIVERSAL_ASESMEN_OFFLINE_GUIDELINES,
  }
}

